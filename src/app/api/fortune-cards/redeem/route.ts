import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureFortuneCardsTables } from '@/app/api/lib/ensure-fortune-cards-tables';
import { COLLECTIONS, canRedeemCollection } from '@/lib/fortune-cards';

// 转义 SQL 字符串
function escapeSqlString(str: string): string {
  return str.replace(/'/g, "''");
}

// 兑换收集组合
export async function POST(request: NextRequest) {
  try {
    // 确保表存在
    await ensureFortuneCardsTables();

    const { userId, collectionName } = await request.json();

    if (!userId || !collectionName) {
      return NextResponse.json(
        { error: '用户ID和收集组合名称不能为空' },
        { status: 400 }
      );
    }

    // 查找收集组合
    const collection = COLLECTIONS.find(c => c.name === collectionName);
    if (!collection) {
      return NextResponse.json({ error: '收集组合不存在' }, { status: 404 });
    }

    const db = await getDb();

    // 检查是否已经兑换过该收集组合
    const existingRedemptionResult = await db.execute(`
      SELECT id
      FROM fortune_card_redemption
      WHERE user_id = ${userId}
        AND collection_name = '${escapeSqlString(collectionName)}'
      LIMIT 1
    `);

    if (existingRedemptionResult.rows.length > 0) {
      return NextResponse.json(
        { error: '该收集组合已经兑换过了' },
        { status: 400 }
      );
    }

    // 获取用户的所有卡牌
    const userCardsResult = await db.execute(`
      SELECT card_type, quantity
      FROM fortune_card_collection
      WHERE user_id = ${userId}
    `);

    const userCards: Record<string, number> = {};
    userCardsResult.rows.forEach((row: any) => {
      userCards[row.card_type] = row.quantity;
    });

    // 检查是否可以兑换
    if (!canRedeemCollection(userCards, collection)) {
      return NextResponse.json(
        { error: '卡牌数量不足，无法兑换' },
        { status: 400 }
      );
    }

    const now = new Date().toISOString();

    // 扣除卡牌数量
    for (const cardName of collection.cards) {
      await db.execute(`
        UPDATE fortune_card_collection
        SET quantity = quantity - 1,
            updated_at = '${now}'
        WHERE user_id = ${userId}
          AND card_type = '${cardName}'
      `);
    }

    // 清理数量为0的卡牌记录
    await db.execute(`
      DELETE FROM fortune_card_collection
      WHERE user_id = ${userId} AND quantity <= 0
    `);

    // 发放奖励
    const rewardType = collection.rewardType;
    const contributionPoints = collection.contributionPoints;
    const fireCoins = collection.fireCoins;

    if (rewardType === 'contribution_points' || rewardType === 'both') {
      await db.execute(`
        UPDATE users
        SET contribution_points = contribution_points + ${contributionPoints},
            updated_at = '${now}'
        WHERE id = ${userId}
      `);

      // 记录贡献点历史
      await db.execute(`
        INSERT INTO point_histories (user_id, points, type, reason, created_at)
        VALUES (${userId}, ${contributionPoints}, 'earn', '集福卡活动: ${collectionName}', '${now}')
      `);
    }

    if (rewardType === 'fire_coins' || rewardType === 'both') {
      await db.execute(`
        UPDATE users
        SET fire_coins = fire_coins + ${fireCoins},
            updated_at = '${now}'
        WHERE id = ${userId}
      `);
    }

    // 记录兑换记录
    await db.execute(`
      INSERT INTO fortune_card_redemption (
        user_id,
        collection_name,
        reward_type,
        contribution_points,
        fire_coins,
        created_at
      )
      VALUES (
        ${userId},
        '${escapeSqlString(collectionName)}',
        '${rewardType}',
        ${contributionPoints},
        ${fireCoins},
        '${now}'
      )
    `);

    // 获取更新后的用户信息
    const userResult = await db.execute(`
      SELECT contribution_points, fire_coins FROM users WHERE id = ${userId}
    `);

    const user = userResult.rows[0];

    // 获取更新后的卡牌列表
    const updatedCardsResult = await db.execute(`
      SELECT card_type, quantity
      FROM fortune_card_collection
      WHERE user_id = ${userId}
      ORDER BY card_type
    `);

    const updatedUserCards: Record<string, number> = {};
    updatedCardsResult.rows.forEach((row: any) => {
      updatedUserCards[row.card_type] = row.quantity;
    });

    return NextResponse.json({
      message: '兑换成功',
      collection: {
        name: collectionName,
        contributionPoints,
        fireCoins,
        emoji: collection.emoji
      },
      user: {
        contributionPoints: user.contribution_points,
        fireCoins: user.fire_coins
      },
      userCards: updatedUserCards
    }, { status: 200 });

  } catch (error) {
    console.error('兑换卡牌失败:', error);
    const errorMessage = error instanceof Error ? error.message : String(error);
    return NextResponse.json(
      { error: '兑换卡牌失败', details: errorMessage },
      { status: 500 }
    );
  }
}
