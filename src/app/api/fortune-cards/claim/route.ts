import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureFortuneCardsTables } from '@/app/api/lib/ensure-fortune-cards-tables';
import { drawRandomCard, CARDS } from '@/lib/fortune-cards';

// 转义 SQL 字符串
function escapeSqlString(str: string): string {
  return str.replace(/'/g, "''");
}

// 每日领取卡牌
export async function POST(request: NextRequest) {
  try {
    // 确保表存在
    await ensureFortuneCardsTables();

    const { userId } = await request.json();

    if (!userId) {
      return NextResponse.json({ error: '用户ID不能为空' }, { status: 400 });
    }

    const db = await getDb();
    const now = new Date();
    const today = now.toISOString().split('T')[0]; // YYYY-MM-DD
    const MAX_CLAIMS_PER_DAY = 2;

    // 检查今日已领取次数
    const claimsResult = await db.execute(`
      SELECT COUNT(*) as count
      FROM fortune_card_daily_claim
      WHERE user_id = ${userId} AND claim_date = '${today}'
    `);

    const claimsCount = parseInt(String(claimsResult.rows[0].count));

    if (claimsCount >= MAX_CLAIMS_PER_DAY) {
      // 计算下一次可领取时间
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      tomorrow.setHours(0, 0, 0, 0);

      return NextResponse.json({
        message: '今日领取次数已用完',
        alreadyClaimed: true,
        claimsCount,
        maxClaimsPerDay: MAX_CLAIMS_PER_DAY,
        remainingClaims: 0,
        nextClaimTime: tomorrow.toISOString()
      }, { status: 200 });
    }

    // 随机抽取一张卡牌
    const cardType = drawRandomCard();
    const card = CARDS[cardType];

    // 记录领取记录
    await db.execute(`
      INSERT INTO fortune_card_daily_claim (user_id, claim_date, claim_time, card_type)
      VALUES (${userId}, '${today}', CURRENT_TIMESTAMP, '${cardType}')
    `);

    // 更新或插入用户卡牌数量
    await db.execute(`
      INSERT INTO fortune_card_collection (user_id, card_type, quantity)
      VALUES (${userId}, '${cardType}', 1)
      ON CONFLICT (user_id, card_type)
      DO UPDATE SET
        quantity = fortune_card_collection.quantity + 1,
        updated_at = CURRENT_TIMESTAMP
    `);

    // 获取用户当前的卡牌总数
    const allCards = await db.execute(`
      SELECT card_type, quantity
      FROM fortune_card_collection
      WHERE user_id = ${userId}
      ORDER BY card_type
    `);

    const userCards: Record<string, number> = {};
    allCards.rows.forEach((row: any) => {
      userCards[row.card_type] = row.quantity;
    });

    const remainingClaims = MAX_CLAIMS_PER_DAY - (claimsCount + 1);

    return NextResponse.json({
      message: '领取成功',
      alreadyClaimed: false,
      card: {
        type: cardType,
        ...card
      },
      userCards,
      claimsCount: claimsCount + 1,
      maxClaimsPerDay: MAX_CLAIMS_PER_DAY,
      remainingClaims
    }, { status: 200 });

  } catch (error) {
    console.error('领取卡牌失败:', error);
    const errorMessage = error instanceof Error ? error.message : String(error);
    return NextResponse.json(
      { error: '领取卡牌失败', details: errorMessage },
      { status: 500 }
    );
  }
}
