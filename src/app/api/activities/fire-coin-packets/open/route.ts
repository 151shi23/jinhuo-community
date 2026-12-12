import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';

/**
 * POST /api/activities/fire-coin-packets/open
 * 开福袋领取🔥币碎片
 */
export async function POST(request: NextRequest) {
  try {
    const { userId } = await request.json();

    if (!userId) {
      return NextResponse.json({
        success: false,
        error: '缺少用户ID'
      }, { status: 400 });
    }

    const db = await getDb();

    // 确保表存在
    try {
      await db.execute(`
        CREATE TABLE IF NOT EXISTS fire_coin_activity_config (
          id SERIAL PRIMARY KEY,
          activity_date DATE NOT NULL UNIQUE,
          total_fragments INTEGER NOT NULL DEFAULT 10000,
          remaining_fragments INTEGER NOT NULL DEFAULT 10000,
          max_per_user INTEGER NOT NULL DEFAULT 1200,
          created_at TIMESTAMP DEFAULT NOW(),
          updated_at TIMESTAMP DEFAULT NOW()
        )
      `);

      await db.execute(`
        CREATE TABLE IF NOT EXISTS fire_coin_user_fragments (
          id SERIAL PRIMARY KEY,
          user_id INTEGER NOT NULL UNIQUE,
          fragment_balance INTEGER NOT NULL DEFAULT 0,
          last_claim_date DATE,
          created_at TIMESTAMP DEFAULT NOW(),
          updated_at TIMESTAMP DEFAULT NOW()
        )
      `);

      await db.execute(`
        CREATE TABLE IF NOT EXISTS fire_coin_fragment_records (
          id SERIAL PRIMARY KEY,
          user_id INTEGER NOT NULL,
          fragments_received INTEGER NOT NULL,
          claim_date DATE NOT NULL,
          created_at TIMESTAMP DEFAULT NOW()
        )
      `);

      await db.execute(`
        CREATE TABLE IF NOT EXISTS fire_coin_exchange_records (
          id SERIAL PRIMARY KEY,
          user_id INTEGER NOT NULL,
          fragments_used INTEGER NOT NULL,
          fire_coins_received INTEGER NOT NULL,
          created_at TIMESTAMP DEFAULT NOW()
        )
      `);

      await db.execute(`
        CREATE TABLE IF NOT EXISTS pointHistories (
          id SERIAL PRIMARY KEY,
          user_id INTEGER NOT NULL,
          type VARCHAR(50) NOT NULL,
          points INTEGER NOT NULL,
          reason TEXT,
          created_at TIMESTAMP DEFAULT NOW()
        )
      `);
    } catch (tableError) {
      console.error('[开福袋] 创建表失败:', tableError);
    }

    // 检查用户是否存在
    const userResult = await db.execute(`
      SELECT id, email FROM users WHERE id = ${userId}
    `);

    if (userResult.rows.length === 0) {
      return NextResponse.json({
        success: false,
        error: '用户不存在'
      }, { status: 404 });
    }

    // 获取今天的活动配置
    const today = new Date().toISOString().split('T')[0];
    const configResult = await db.execute(`
      SELECT * FROM fire_coin_activity_config WHERE activity_date = '${today}'
    `);

    if (configResult.rows.length === 0) {
      // 如果今天的配置不存在，创建一个（新的一天，重置碎片数量）
      await db.execute(`
        INSERT INTO fire_coin_activity_config (activity_date, total_fragments, remaining_fragments, max_per_user)
        VALUES ('${today}', 10000, 10000, 1200)
      `);
      // 重新查询刚刚创建的配置
      const newConfigResult = await db.execute(`
        SELECT * FROM fire_coin_activity_config WHERE activity_date = '${today}'
      `);
      configResult.rows = newConfigResult.rows;
    }

    const config = configResult.rows[0] as {
      total_fragments: number;
      remaining_fragments: number;
      max_per_user: number;
    };

    // 检查剩余碎片是否足够
    if (config.remaining_fragments <= 0) {
      return NextResponse.json({
        success: false,
        error: '今日🔥币碎片已发完，请明天再来！',
        remainingFragments: 0,
        totalFragments: config.total_fragments
      }, { status: 400 });
    }

    // 获取用户碎片余额
    let userFragmentsResult = await db.execute(`
      SELECT * FROM fire_coin_user_fragments WHERE user_id = ${userId}
    `);

    let userFragments: any = null;
    let isFirstTimeUser = false; // 标记是否是第一次开福袋
    
    if (userFragmentsResult.rows.length > 0) {
      userFragments = userFragmentsResult.rows[0];

      // 检查用户今天是否已经领取过
      if (userFragments.last_claim_date === today) {
        return NextResponse.json({
          success: false,
          error: '您今天已经领取过福袋了，请明天再来！',
          nextResetTime: getNextResetTime()
        }, { status: 400 });
      }
    } else {
      // 用户第一次开福袋
      isFirstTimeUser = true;
      console.log(`[开福袋] 用户 ${userId} 第一次开福袋`);
    }

    // 查询用户的兑换记录，计算总共兑换的🔥币数量
    const exchangeRecordsResult = await db.execute(`
      SELECT COALESCE(SUM(fire_coins_received), 0) as total_fire_coins_exchanged
      FROM fire_coin_exchange_records
      WHERE user_id = ${userId}
    `);
    
    const totalFireCoinsExchanged = (exchangeRecordsResult.rows[0]?.total_fire_coins_exchanged || 0) as number;
    console.log(`[开福袋] 用户 ${userId} 累计兑换 ${totalFireCoinsExchanged}🔥币`);

    // 随机生成碎片数量
    let minFragments = 1;
    let maxFragments = config.max_per_user;
    let probabilityType = '普通用户';

    // 如果是第一次开福袋，使用 800~1700 的概率
    if (isFirstTimeUser) {
      minFragments = 800;
      maxFragments = Math.min(1700, config.remaining_fragments);
      probabilityType = '首次开福袋';
      console.log(`[开福袋] 首次开福袋概率：${minFragments}~${maxFragments} 碎片`);
    } 
    // 如果用户兑换了10个🔥币以上，启用新的概率
    else if (totalFireCoinsExchanged >= 10) {
      minFragments = 10;
      maxFragments = Math.min(300, config.remaining_fragments);
      probabilityType = '高级用户';
      console.log(`[开福袋] 高级用户概率：${minFragments}~${maxFragments} 碎片`);
    } 
    // 普通用户概率
    else {
      maxFragments = Math.min(config.max_per_user, config.remaining_fragments);
      console.log(`[开福袋] 普通用户概率：${minFragments}~${maxFragments} 碎片`);
    }

    // 随机生成碎片数
    const fragmentsReceived = Math.floor(Math.random() * (maxFragments - minFragments + 1)) + minFragments;
    console.log(`[开福袋] 用户 ${userId} 获得 ${fragmentsReceived} 碎片 (${probabilityType})`);

    // 更新活动剩余碎片
    await db.execute(`
      UPDATE fire_coin_activity_config
      SET remaining_fragments = remaining_fragments - ${fragmentsReceived}
      WHERE activity_date = '${today}'
    `);

    // 更新用户碎片余额
    if (userFragments) {
      await db.execute(`
        UPDATE fire_coin_user_fragments
        SET fragment_balance = fragment_balance + ${fragmentsReceived},
            last_claim_date = '${today}',
            updated_at = NOW()
        WHERE user_id = ${userId}
      `);
    } else {
      await db.execute(`
        INSERT INTO fire_coin_user_fragments (user_id, fragment_balance, last_claim_date)
        VALUES (${userId}, ${fragmentsReceived}, '${today}')
      `);
    }

    // 记录领取记录
    await db.execute(`
      INSERT INTO fire_coin_fragment_records (user_id, fragments_received, claim_date)
      VALUES (${userId}, ${fragmentsReceived}, '${today}')
    `);

    // 获取更新后的配置
    const updatedConfigResult = await db.execute(`
      SELECT remaining_fragments FROM fire_coin_activity_config WHERE activity_date = '${today}'
    `);

    // 获取更新后的用户碎片余额
    const updatedUserResult = await db.execute(`
      SELECT fragment_balance FROM fire_coin_user_fragments WHERE user_id = ${userId}
    `);

    return NextResponse.json({
      success: true,
      message: `恭喜获得 ${fragmentsReceived} 个🔥币碎片！`,
      fragmentsReceived,
      userFragmentBalance: updatedUserResult.rows[0]?.fragment_balance || 0,
      remainingFragments: updatedConfigResult.rows[0]?.remaining_fragments || 0,
      totalFragments: config.total_fragments,
      nextResetTime: getNextResetTime()
    });
  } catch (error) {
    console.error('开福袋失败:', error);
    return NextResponse.json({
      success: false,
      error: '开福袋失败'
    }, { status: 500 });
  }
}

/**
 * 获取下一次重置时间（第二天0点）
 */
function getNextResetTime(): string {
  const now = new Date();
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  tomorrow.setHours(0, 0, 0, 0);
  return tomorrow.toISOString();
}
