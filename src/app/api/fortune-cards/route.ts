export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureFortuneCardsTables } from '@/app/api/lib/ensure-fortune-cards-tables';
import { CARDS, COLLECTIONS, getRedeemableCollections } from '@/lib/fortune-cards';

// 查询用户的卡牌收集情况
export async function GET(request: NextRequest) {
  try {
    // 确保表存在
    await ensureFortuneCardsTables();

    const searchParams = request.nextUrl.searchParams;
    const userId = searchParams.get('userId');

    if (!userId) {
      return NextResponse.json({ error: '用户ID不能为空' }, { status: 400 });
    }

    const db = await getDb();
    const today = new Date().toISOString().split('T')[0];
    const MAX_CLAIMS_PER_DAY = 2;

    // 获取用户的所有卡牌
    const userCardsResult = await db.execute(`
      SELECT card_type, quantity
      FROM fortune_card_collection
      WHERE user_id = ${userId}
      ORDER BY card_type
    `);

    const userCards: Record<string, number> = {};
    userCardsResult.rows.forEach((row: any) => {
      userCards[row.card_type] = row.quantity;
    });

    // 检查今日已领取次数和领取记录
    const claimResult = await db.execute(`
      SELECT card_type, claim_time
      FROM fortune_card_daily_claim
      WHERE user_id = ${userId} AND claim_date = '${today}'
      ORDER BY claim_time
    `);

    const todayClaims = claimResult.rows;
    const claimsCount = todayClaims.length;
    const remainingClaims = Math.max(0, MAX_CLAIMS_PER_DAY - claimsCount);
    const hasClaimedToday = claimsCount > 0;

    // 获取最后一次领取的卡牌
    const lastClaimCard = hasClaimedToday ? todayClaims[todayClaims.length - 1].card_type : null;

    // 计算下一次可领取时间（如果已经领完今天的次数，显示到第二天0点）
    let nextClaimTime = null;
    if (remainingClaims === 0) {
      const now = new Date();
      const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0);
      nextClaimTime = tomorrow.toISOString();
    }

    // 获取用户已兑换的收集组合
    const redeemedCollectionsResult = await db.execute(`
      SELECT collection_name
      FROM fortune_card_redemption
      WHERE user_id = ${userId}
    `);

    const redeemedCollections = new Set(
      redeemedCollectionsResult.rows.map((row: any) => row.collection_name)
    );

    // 获取可兑换的收集组合
    const redeemableCollections = getRedeemableCollections(userCards);

    // 计算每个收集组合的完成度
    const collectionProgress = COLLECTIONS.map(collection => {
      const progress = collection.cards.map(cardName => {
        const needed = collection.cards.filter(c => c === cardName).length;
        const have = userCards[cardName] || 0;
        return {
          type: cardName,
          ...CARDS[cardName as keyof typeof CARDS],
          needed,
          have,
          completed: have >= needed
        };
      });

      const isCompleted = progress.every(p => p.completed);
      const isRedeemable = redeemableCollections.some(c => c.name === collection.name) && !redeemedCollections.has(collection.name);

      return {
        ...collection,
        progress,
        isCompleted,
        isRedeemable
      };
    });

    return NextResponse.json({
      userCards,
      hasClaimedToday,
      todayCard: lastClaimCard ? { type: lastClaimCard, ...CARDS[lastClaimCard as keyof typeof CARDS] } : null,
      todayCards: todayClaims.map((claim: any) => ({
        type: claim.card_type,
        ...CARDS[claim.card_type as keyof typeof CARDS],
        claimTime: claim.claim_time
      })),
      claimsCount,
      maxClaimsPerDay: MAX_CLAIMS_PER_DAY,
      remainingClaims,
      nextClaimTime,
      redeemableCollections: redeemableCollections.map(c => c.name),
      collectionProgress
    }, { status: 200 });

  } catch (error) {
    console.error('查询卡牌失败:', error);
    const errorMessage = error instanceof Error ? error.message : String(error);
    return NextResponse.json(
      { error: '查询卡牌失败', details: errorMessage },
      { status: 500 }
    );
  }
}
