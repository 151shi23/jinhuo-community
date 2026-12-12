import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureNewYearFlipTables } from '@/app/api/lib/ensure-new-year-flip-tables';
import {
  drawReward,
  ACTIVITY_CONFIG,
  isAdminUser,
  generateWinId,
  formatWinTime,
  FLIP_CONFIGS
} from '@/lib/new-year-flip';
import { ADMIN_EMAILS } from '@/app/config/admin-emails';

// 转义 SQL 字符串
function escapeSqlString(str: string): string {
  return str.replace(/'/g, "''");
}

// 翻牌
export async function POST(request: NextRequest) {
  try {
    // 确保表存在
    await ensureNewYearFlipTables();

    const { userId, userEmail, cost } = await request.json();

    if (!userId || !userEmail || !cost) {
      return NextResponse.json(
        { error: '用户ID、邮箱和花费不能为空' },
        { status: 400 }
      );
    }

    // 验证花费金额
    if (!FLIP_CONFIGS[cost]) {
      return NextResponse.json(
        { error: '无效的花费金额，支持 1、5、8、12、16 🔥币' },
        { status: 400 }
      );
    }

    // 获取今天翻牌次数，用于验证翻牌顺序
    const db = await getDb();
    const now = new Date();
    const today = now.toISOString().split('T')[0];

    // 检查用户今天已翻牌次数
    const todayFlipResult = await db.execute(`
      SELECT COUNT(*) as count
      FROM new_year_flip_records
      WHERE user_id = ${userId}
        AND DATE(created_at) = '${today}'
    `);
    const todayFlipCount = parseInt(String(todayFlipResult.rows[0].count));

    // 验证翻牌顺序：按照 1 → 5 → 8 → 12 → 16 的顺序翻牌
    const COST_SEQUENCE = [1, 5, 8, 12, 16];
    const expectedCost = COST_SEQUENCE[todayFlipCount];
    if (cost !== expectedCost) {
      return NextResponse.json(
        { error: `翻牌顺序错误，第 ${todayFlipCount + 1} 次翻牌需要花费 ${expectedCost} 🔥币` },
        { status: 400 }
      );
    }

    if (todayFlipCount >= ACTIVITY_CONFIG.MAX_FLIPS_PER_DAY) {
      return NextResponse.json(
        { error: `今日翻牌次数已用完，请明天再试` },
        { status: 400 }
      );
    }

    // 检查用户总翻牌次数
    const totalFlipResult = await db.execute(`
      SELECT COUNT(*) as count
      FROM new_year_flip_records
      WHERE user_id = ${userId}
    `);
    const totalFlipCount = parseInt(String(totalFlipResult.rows[0].count));

    if (totalFlipCount >= ACTIVITY_CONFIG.MAX_TOTAL_FLIPS) {
      return NextResponse.json(
        { error: '活动翻牌次数已用完，感谢参与' },
        { status: 400 }
      );
    }

    // 检查用户🔥币余额
    const userResult = await db.execute(`
      SELECT fire_coins, email
      FROM users
      WHERE id = ${userId}
    `);

    if (userResult.rows.length === 0) {
      return NextResponse.json(
        { error: '用户不存在' },
        { status: 404 }
      );
    }

    const userRow = userResult.rows[0];
    const userFireCoins = Number(userRow.fire_coins || 0);

    if (userFireCoins < cost) {
      return NextResponse.json(
        { error: `🔥币余额不足，当前余额：${userFireCoins}，需要：${cost}` },
        { status: 400 }
      );
    }

    // 抽取奖品
    let reward = drawReward(cost);

    // 检查是否已达到主题名额限制
    if (reward.type === 'theme') {
      const themeWinnersResult = await db.execute(`
        SELECT COUNT(*) as count
        FROM new_year_theme_winners
      `);
      const themeWinnersCount = parseInt(String(themeWinnersResult.rows[0].count));

      if (themeWinnersCount >= ACTIVITY_CONFIG.THEME_WINNERS_COUNT) {
        // 主题名额已满，重新抽取（替换为贡献点）
        reward = {
          type: 'contribution_points',
          value: 6,
          name: '6 贡献点',
          emoji: '🎯',
          probability: 0
        };
      } else if (isAdminUser(userEmail)) {
        // 管理员不能获得主题，重新抽取
        reward = {
          type: 'contribution_points',
          value: 6,
          name: '6 贡献点',
          emoji: '🎯',
          probability: 0
        };
      } else if (cost < 8) {
        // 花费少于8🔥币不能获得主题，重新抽取
        reward = {
          type: 'contribution_points',
          value: 4,
          name: '4 贡献点',
          emoji: '🎯',
          probability: 0
        };
      }
    }

    // 检查现金相关逻辑
    if (reward.type === 'cash') {
      // 检查总现金池
      const cashPoolResult = await db.execute(`
        SELECT COALESCE(SUM(amount), 0) as total
        FROM new_year_cash_winners
      `);
      const totalCashPool = Number(cashPoolResult.rows[0].total);

      if (totalCashPool >= ACTIVITY_CONFIG.MAX_TOTAL_CASH_POOL) {
        // 现金池已用完，重新抽取
        reward = {
          type: 'contribution_points',
          value: 6,
          name: '6 贡献点',
          emoji: '🎯',
          probability: 0
        };
      } else {
        // 检查用户已获得的现金
        const userCashResult = await db.execute(`
          SELECT COALESCE(SUM(amount), 0) as total
          FROM new_year_cash_winners
          WHERE user_id = ${userId}
        `);
        const userCashTotal = Number(userCashResult.rows[0].total);

        if (userCashTotal >= ACTIVITY_CONFIG.MAX_USER_CASH) {
          // 用户现金上限已达到，重新抽取
          reward = {
            type: 'contribution_points',
            value: 6,
            name: '6 贡献点',
            emoji: '🎯',
            probability: 0
          };
        } else {
          // 检查是否超过用户上限
          const remainingCashForUser = ACTIVITY_CONFIG.MAX_USER_CASH - userCashTotal;
          if (reward.value > remainingCashForUser) {
            // 调整为剩余可用金额
            reward.value = remainingCashForUser;
            reward.name = `${remainingCashForUser} 元现金`;
          }

          // 检查是否超过总现金池
          const remainingCashPool = ACTIVITY_CONFIG.MAX_TOTAL_CASH_POOL - totalCashPool;
          if (reward.value > remainingCashPool) {
            // 调整为现金池剩余金额
            reward.value = remainingCashPool;
            reward.name = `${remainingCashPool} 元现金`;
          }
        }
      }
    }

    // 保底机制：第10次翻牌确保用户至少获得3元现金
    const isTenthFlip = totalFlipCount === 9; // 第10次翻牌（0-9）
    if (isTenthFlip) {
      // 检查用户已获得的现金总数
      const userCashResult = await db.execute(`
        SELECT COALESCE(SUM(amount), 0) as total
        FROM new_year_cash_winners
        WHERE user_id = ${userId}
      `);
      const userCashTotal = Number(userCashResult.rows[0].total);

      if (userCashTotal < ACTIVITY_CONFIG.MIN_GUARANTEED_CASH_AFTER_10_FLIPS) {
        // 用户未达到保底3元，强制给予现金
        const guaranteedAmount = ACTIVITY_CONFIG.MIN_GUARANTEED_CASH_AFTER_10_FLIPS - userCashTotal;
        const cashPoolResult = await db.execute(`
          SELECT COALESCE(SUM(amount), 0) as total
          FROM new_year_cash_winners
        `);
        const totalCashPool = Number(cashPoolResult.rows[0].total);
        const remainingCashPool = ACTIVITY_CONFIG.MAX_TOTAL_CASH_POOL - totalCashPool;

        if (remainingCashPool >= guaranteedAmount) {
          // 现金池足够，给予保底现金
          reward = {
            type: 'cash',
            value: guaranteedAmount,
            name: `${guaranteedAmount} 元现金（保底）`,
            emoji: '💰',
            probability: 0
          };
        } else if (remainingCashPool > 0) {
          // 现金池不足，给予剩余现金
          reward = {
            type: 'cash',
            value: remainingCashPool,
            name: `${remainingCashPool} 元现金（保底）`,
            emoji: '💰',
            probability: 0
          };
        }
        // 如果现金池已用完，保持原奖励
      }
    }

    // 扣除🔥币
    await db.execute(`
      UPDATE users
      SET fire_coins = fire_coins - ${cost},
          updated_at = '${now.toISOString()}'
      WHERE id = ${userId}
    `);

    // 发放奖励
    const nowStr = now.toISOString();
    let additionalInfo: any = {};

    if (reward.type === 'contribution_points') {
      await db.execute(`
        UPDATE users
        SET contribution_points = contribution_points + ${reward.value},
            updated_at = '${nowStr}'
        WHERE id = ${userId}
      `);

      // 记录贡献点历史
      await db.execute(`
        INSERT INTO point_histories (user_id, points, type, reason, created_at)
        VALUES (${userId}, ${reward.value}, 'earn', '新春翻牌活动', '${nowStr}')
      `);
    } else if (reward.type === 'fire_coins') {
      await db.execute(`
        UPDATE users
        SET fire_coins = fire_coins + ${reward.value},
            updated_at = '${nowStr}'
        WHERE id = ${userId}
      `);
    } else if (reward.type === 'theme') {
      // 记录主题获奖
      await db.execute(`
        INSERT INTO new_year_theme_winners (user_id, created_at)
        VALUES (${userId}, '${nowStr}')
      `);

      additionalInfo = {
        theme: {
          note: '新春主题永久使用权已发放',
          contact: '请联系管理员领取主题'
        }
      };
    } else if (reward.type === 'cash') {
      const winId = generateWinId();
      const winTime = formatWinTime(now);

      // 记录现金中奖
      await db.execute(`
        INSERT INTO new_year_cash_winners (user_id, user_email, amount, win_id, created_at)
        VALUES (${userId}, '${escapeSqlString(userEmail)}', ${reward.value}, '${winId}', '${nowStr}')
      `);

      additionalInfo = {
        cash: {
          winId,
          winTime,
          qq: '123456789',
          note: '请提供完整的中奖截图'
        }
      };
    }

    // 记录翻牌记录
    await db.execute(`
      INSERT INTO new_year_flip_records (user_id, cost, reward_type, reward_value, reward_name, created_at)
      VALUES (${userId}, ${cost}, '${reward.type}', ${reward.value}, '${escapeSqlString(reward.name)}', '${nowStr}')
    `);

    // 获取更新后的用户信息
    const updatedUserResult = await db.execute(`
      SELECT contribution_points, fire_coins FROM users WHERE id = ${userId}
    `);
    const updatedUser = updatedUserResult.rows[0];

    // 计算剩余翻牌次数
    const newTodayFlipCount = todayFlipCount + 1;
    const newTotalFlipCount = totalFlipCount + 1;
    const remainingTodayFlips = ACTIVITY_CONFIG.MAX_FLIPS_PER_DAY - newTodayFlipCount;
    const remainingTotalFlips = ACTIVITY_CONFIG.MAX_TOTAL_FLIPS - newTotalFlipCount;

    // 计算刷新倒计时
    let nextRefreshTime = null;
    if (remainingTodayFlips === 0 && remainingTotalFlips > 0) {
      const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0);
      nextRefreshTime = tomorrow.toISOString();
    }

    // 获取现金池信息
    const cashPoolResult = await db.execute(`
      SELECT COALESCE(SUM(amount), 0) as total
      FROM new_year_cash_winners
    `);
    const remainingCashPool = ACTIVITY_CONFIG.MAX_TOTAL_CASH_POOL - Number(cashPoolResult.rows[0].total);

    return NextResponse.json({
      message: '翻牌成功',
      reward,
      user: {
        contributionPoints: Number(updatedUser.contribution_points || 0),
        fireCoins: Number(updatedUser.fire_coins || 0)
      },
      activity: {
        remainingTodayFlips,
        remainingTotalFlips,
        nextRefreshTime,
        remainingCashPool
      },
      ...additionalInfo
    }, { status: 200 });

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    return NextResponse.json(
      { error: '翻牌失败', details: errorMessage },
      { status: 500 }
    );
  }
}
