import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';

const FRAGMENTS_PER_FIRE_COIN = 1000; // 1000碎片换2🔥币

/**
 * POST /api/activities/fire-coin-packets/exchange
 * 兑换🔥币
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
      console.error('[兑换] 创建表失败:', tableError);
    }

    // 检查用户是否存在
    const userResult = await db.execute(`
      SELECT id, email, fire_coins FROM users WHERE id = ${userId}
    `);

    if (userResult.rows.length === 0) {
      return NextResponse.json({
        success: false,
        error: '用户不存在'
      }, { status: 404 });
    }

    const user = userResult.rows[0] as {
      id: number;
      email: string;
      fire_coins: number;
    };

    // 获取用户碎片余额
    const userFragmentsResult = await db.execute(`
      SELECT fragment_balance FROM fire_coin_user_fragments WHERE user_id = ${userId}
    `);

    if (userFragmentsResult.rows.length === 0) {
      return NextResponse.json({
        success: false,
        error: '您还没有🔥币碎片'
      }, { status: 400 });
    }

    const fragmentBalance = (userFragmentsResult.rows[0] as { fragment_balance: number }).fragment_balance || 0;

    if (fragmentBalance < FRAGMENTS_PER_FIRE_COIN) {
      return NextResponse.json({
        success: false,
        error: `碎片不足，需要 ${FRAGMENTS_PER_FIRE_COIN} 个碎片才能兑换`,
        fragmentBalance,
        required: FRAGMENTS_PER_FIRE_COIN
      }, { status: 400 });
    }

    // 计算可以兑换的数量（1000碎片 = 2🔥币）
    const exchangeCount = Math.floor(fragmentBalance / FRAGMENTS_PER_FIRE_COIN);
    const fragmentsUsed = exchangeCount * FRAGMENTS_PER_FIRE_COIN;
    const fireCoinsReceived = exchangeCount * 2;

    // 更新用户碎片余额
    await db.execute(`
      UPDATE fire_coin_user_fragments
      SET fragment_balance = fragment_balance - ${fragmentsUsed},
          updated_at = NOW()
      WHERE user_id = ${userId}
    `);

    // 更新用户🔥币余额
    const currentFireCoins = (user.fire_coins || 0) as number;
    await db.execute(`
      UPDATE users
      SET fire_coins = fire_coins + ${fireCoinsReceived}
      WHERE id = ${userId}
    `);

    // 记录交易历史
    await db.execute(`
      INSERT INTO pointHistories (user_id, type, points, reason, created_at)
      VALUES (${userId}, 'fire_coin_exchange', ${fireCoinsReceived}, '🔥币碎片兑换', NOW())
    `);

    // 记录兑换记录
    await db.execute(`
      INSERT INTO fire_coin_exchange_records (user_id, fragments_used, fire_coins_received)
      VALUES (${userId}, ${fragmentsUsed}, ${fireCoinsReceived})
    `);

    // 获取更新后的用户碎片余额
    const updatedUserFragmentsResult = await db.execute(`
      SELECT fragment_balance FROM fire_coin_user_fragments WHERE user_id = ${userId}
    `);

    // 获取更新后的用户🔥币余额
    const updatedUserResult = await db.execute(`
      SELECT fire_coins FROM users WHERE id = ${userId}
    `);

    const newFragmentBalance = (updatedUserFragmentsResult.rows[0] as { fragment_balance: number } | undefined)?.fragment_balance || 0;
    const newFireCoinsBalance = (updatedUserResult.rows[0] as { fire_coins: number } | undefined)?.fire_coins || 0;

    return NextResponse.json({
      success: true,
      message: `成功兑换 ${fireCoinsReceived}🔥币！`,
      fragmentsUsed,
      fireCoinsReceived,
      oldFragmentBalance: fragmentBalance,
      newFragmentBalance,
      oldFireCoinsBalance: currentFireCoins,
      newFireCoinsBalance
    });
  } catch (error) {
    console.error('兑换失败:', error);
    return NextResponse.json({
      success: false,
      error: '兑换失败'
    }, { status: 500 });
  }
}
