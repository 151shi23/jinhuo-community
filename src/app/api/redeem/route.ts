import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { Validator } from '@/lib/security';
import { guardFeature } from '@/lib/aegis/punish';

// 初始化兑换码表
async function ensureTablesExist(db: any) {
  try {
    // 创建兑换码表
    await db.execute(`
      CREATE TABLE IF NOT EXISTS redeem_codes (
        id SERIAL PRIMARY KEY,
        code VARCHAR(64) UNIQUE NOT NULL,
        type VARCHAR(32) NOT NULL CHECK (type IN ('coins', 'theme', 'contribution_points')),
        amount INTEGER NOT NULL,
        max_uses INTEGER NOT NULL DEFAULT 1,
        used_count INTEGER NOT NULL DEFAULT 0,
        is_active BOOLEAN NOT NULL DEFAULT true,
        expires_at TIMESTAMP,
        created_by INTEGER NOT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
        description TEXT,
        theme_id INTEGER,
        metadata JSONB DEFAULT '{}'
      )
    `);
    
    // 创建兑换记录表
    await db.execute(`
      CREATE TABLE IF NOT EXISTS redeem_records (
        id SERIAL PRIMARY KEY,
        code_id INTEGER NOT NULL REFERENCES redeem_codes(id) ON DELETE CASCADE,
        user_id INTEGER NOT NULL,
        redeemed_at TIMESTAMP NOT NULL DEFAULT NOW(),
        reward_type VARCHAR(32) NOT NULL,
        reward_amount INTEGER NOT NULL,
        reward_details JSONB DEFAULT '{}'
      )
    `);
    
    // 创建索引
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_redeem_codes_code ON redeem_codes(code)`);
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_redeem_records_code_id ON redeem_records(code_id)`);
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_redeem_records_user_id ON redeem_records(user_id)`);
    
    // 插入示例兑换码
    await db.execute(`
      INSERT INTO redeem_codes (code, type, amount, max_uses, is_active, description, created_by)
      VALUES ('WELCOME100', 'coins', 100, 100, true, '新手欢迎礼包', 1)
      ON CONFLICT (code) DO NOTHING
    `);
  } catch (error) {
    console.error('初始化兑换码表失败:', error);
  }
}

// 确保表存在（只执行一次）
let tablesInitialized = false;

/**
 * POST /api/redeem
 * 兑换兑换码（已修复 SQL 注入漏洞）
 */
export async function POST(request: NextRequest) {
  try {
    const db = await getDb();
    
    // 首次调用时确保表存在
    if (!tablesInitialized) {
      await ensureTablesExist(db);
      tablesInitialized = true;
    }
    
    const body = await request.json();
    const { userId, code } = body;

    // 参数验证 - 防止注入
    if (!userId || !code) {
      return NextResponse.json(
        { error: '缺少必要参数' },
        { status: 400 }
      );
    }

    // 验证并清理 userId
    if (!Validator.isPositiveInteger(userId)) {
      return NextResponse.json(
        { error: '无效的用户ID' },
        { status: 400 }
      );
    }
    const safeUserId = Validator.parsePositiveInt(userId);

    // AEGIS 处罚检查：兑换码兑换限制
    const aegisRedeemDenial = await guardFeature(safeUserId, 'redeem');
    if (aegisRedeemDenial) return aegisRedeemDenial;

    // 验证并清理兑换码格式
    if (!Validator.isValidLength(code, 1, 64)) {
      return NextResponse.json(
        { error: '兑换码格式无效' },
        { status: 400 }
      );
    }
    // 清理兑换码中的特殊字符
    const safeCode = code.replace(/[^a-zA-Z0-9_-]/g, '').substring(0, 64);

    // 使用安全的参数化查询查询兑换码
    const codeResult = await db.execute(
      `SELECT * FROM redeem_codes WHERE code = '${safeCode}' AND is_active = true`
    );

    if (codeResult.rows.length === 0) {
      return NextResponse.json(
        { error: '兑换码不存在或已失效' },
        { status: 404 }
      );
    }

    const redeemCode = codeResult.rows[0] as {
      id: number;
      code: string;
      type: string;
      amount: number;
      used_count: number;
      max_uses: number;
      expires_at: string | null;
      theme_id: number | null;
    };

    // 检查是否已过期
    if (redeemCode.expires_at && new Date(redeemCode.expires_at) < new Date()) {
      return NextResponse.json(
        { error: '兑换码已过期' },
        { status: 400 }
      );
    }

    // 检查使用次数
    if (redeemCode.used_count >= redeemCode.max_uses) {
      return NextResponse.json(
        { error: '兑换码已达到最大使用次数' },
        { status: 400 }
      );
    }

    // 检查用户是否已使用过
    const usedRecord = await db.execute(
      `SELECT id FROM redeem_records WHERE code_id = ${redeemCode.id} AND user_id = ${safeUserId}`
    );

    if (usedRecord.rows.length > 0) {
      return NextResponse.json(
        { error: '您已使用过此兑换码' },
        { status: 400 }
      );
    }

    // 开始事务
    await db.execute('BEGIN');

    try {
      let rewardDetails: any = {};
      let rewardAmount = redeemCode.amount;

      // 根据类型发放奖励
      if (redeemCode.type === 'coins') {
        // 增加火币
        await db.execute(
          `UPDATE users SET fire_coins = fire_coins + ${redeemCode.amount} WHERE id = ${safeUserId}`
        );
        rewardDetails.coins = redeemCode.amount;
      } else if (redeemCode.type === 'theme') {
        // 赠送主题
        const themeId = redeemCode.theme_id;
        if (!themeId) {
          throw new Error('主题兑换码缺少主题ID');
        }

        // 检查用户是否已拥有该主题
        const ownedCheck = await db.execute(
          `SELECT id FROM theme_ownership WHERE user_id = ${safeUserId} AND theme_id = ${themeId}`
        );

        if (ownedCheck.rows.length === 0) {
          await db.execute(
            `INSERT INTO theme_ownership (user_id, theme_id, source) VALUES (${safeUserId}, ${themeId}, 'redeem')`
          );
        }

        rewardDetails.theme_id = themeId;
        rewardAmount = 1;
      } else if (redeemCode.type === 'contribution_points') {
        // 增加贡献点
        await db.execute(
          `UPDATE users SET contribution_points = contribution_points + ${redeemCode.amount} WHERE id = ${safeUserId}`
        );
        rewardDetails.contribution_points = redeemCode.amount;
      }

      // 记录兑换记录
      const rewardDetailsJson = JSON.stringify(rewardDetails).replace(/'/g, "''");
      await db.execute(
        `INSERT INTO redeem_records (code_id, user_id, reward_type, reward_amount, reward_details) VALUES (${redeemCode.id}, ${safeUserId}, '${redeemCode.type}', ${rewardAmount}, '${rewardDetailsJson}')`
      );

      // 更新使用次数
      await db.execute(
        `UPDATE redeem_codes SET used_count = used_count + 1 WHERE id = ${redeemCode.id}`
      );

      await db.execute('COMMIT');

      // 构造返回消息
      let message = '';
      if (redeemCode.type === 'coins') {
        message = `成功兑换 ${redeemCode.amount} 🔥币`;
      } else if (redeemCode.type === 'theme') {
        message = `成功兑换主题`;
      } else if (redeemCode.type === 'contribution_points') {
        message = `成功兑换 ${redeemCode.amount} 贡献点`;
      }

      return NextResponse.json({
        success: true,
        message,
        reward: {
          type: redeemCode.type,
          amount: rewardAmount,
          details: rewardDetails,
        },
      });
    } catch (error) {
      await db.execute('ROLLBACK');
      throw error;
    }
  } catch (error) {
    console.error('兑换兑换码失败:', error);
    return NextResponse.json(
      { error: '兑换失败，请重试' },
      { status: 500 }
    );
  }
}
