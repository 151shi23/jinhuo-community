export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';

/**
 * GET /api/activities/fire-coin-packets/status?userId=xxx
 * 获取活动状态
 */
export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const userId = searchParams.get('userId');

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
    } catch (tableError) {
      console.error('[活动状态] 创建表失败:', tableError);
    }

    // 获取今天的活动配置
    const today = new Date().toISOString().split('T')[0];
    console.log('[活动状态] 查询活动配置，日期:', today);

    let configResult;
    try {
      configResult = await db.execute(`
        SELECT * FROM fire_coin_activity_config WHERE activity_date = '${today}'
      `);
      console.log('[活动状态] 查询成功，行数:', configResult.rows.length);
    } catch (error) {
      console.error('[活动状态] 查询活动配置失败:', error);
      throw error;
    }

    let config: any = null;
    if (configResult.rows.length === 0) {
      // 如果今天的配置不存在，创建一个
      await db.execute(`
        INSERT INTO fire_coin_activity_config (activity_date, total_fragments, remaining_fragments, max_per_user)
        VALUES ('${today}', 10000, 10000, 1200)
      `);
      config = {
        activity_date: today,
        total_fragments: 10000,
        remaining_fragments: 10000,
        max_per_user: 1200
      };
    } else {
      config = configResult.rows[0];
    }

    // 获取用户碎片余额
    let userFragmentsResult = await db.execute(`
      SELECT * FROM fire_coin_user_fragments WHERE user_id = ${userId}
    `);

    let userFragments: any = null;
    if (userFragmentsResult.rows.length > 0) {
      userFragments = userFragmentsResult.rows[0];
    }

    // 计算下一次重置时间
    const now = new Date();
    const tomorrow = new Date(now);
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(0, 0, 0, 0);

    // 检查用户今天是否已经领取过
    const canClaim = !userFragments || userFragments.last_claim_date !== today;

    // 检查用户是否是第一次开福袋
    const isFirstTimeUser = !userFragments;

    // 查询用户的兑换记录
    const exchangeRecordsResult = await db.execute(`
      SELECT COALESCE(SUM(fire_coins_received), 0) as total_fire_coins_exchanged
      FROM fire_coin_exchange_records
      WHERE user_id = ${userId}
    `);
    
    const totalFireCoinsExchanged = (exchangeRecordsResult.rows[0]?.total_fire_coins_exchanged || 0) as number;

    // 判断用户是否为高级用户（兑换了10个🔥币以上）
    const isAdvancedUser = totalFireCoinsExchanged >= 10;

    // 确定用户的概率范围
    let probabilityRange = '';
    if (isFirstTimeUser) {
      probabilityRange = '800~1700 碎片 (首次)';
    } else if (isAdvancedUser) {
      probabilityRange = '10~300 碎片';
    } else {
      probabilityRange = '1~1200 碎片';
    }

    return NextResponse.json({
      success: true,
      activity: {
        totalFragments: config.total_fragments,
        remainingFragments: config.remaining_fragments,
        maxPerUser: config.max_per_user,
        isDepleted: config.remaining_fragments <= 0
      },
      user: {
        fragmentBalance: userFragments?.fragment_balance || 0,
        lastClaimDate: userFragments?.last_claim_date || null,
        canClaim,
        nextResetTime: tomorrow.toISOString(),
        isFirstTimeUser,
        totalFireCoinsExchanged,
        isAdvancedUser,
        probabilityRange
      }
    });
  } catch (error) {
    console.error('获取活动状态失败:', error);
    return NextResponse.json({
      success: false,
      error: '获取活动状态失败'
    }, { status: 500 });
  }
}
