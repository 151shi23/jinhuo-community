import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { ensureAllTables } from '@/app/api/lib/ensure-tables';
import { users, pointHistories } from '@/storage/database/shared/schema';
import { eq, sql } from 'drizzle-orm';

export const dynamic = 'force-dynamic';

interface ShareCodeRow {
  id: number;
  code: string;
  creator_id: number;
  type: string;
  target_type: string | null;
  target_id: number | null;
  fire_coins_amount: number;
  contribution_points_amount: number;
  max_uses: number;
  current_uses: number;
  status: string;
  description: string | null;
  expires_at: string | null;
  content_html: string | null;
  content_markdown: string | null;
  content_text: string | null;
  red_packet_total: number;
  red_packet_count: number;
  red_packet_remaining: number;
}

// POST - 查询或兑换口令
export async function POST(request: NextRequest) {
  try {
    await ensureAllTables();
    const userId = request.headers.get('Authorization')?.replace('Bearer ', '');
    if (!userId) {
      return NextResponse.json({ error: '未登录' }, { status: 401 });
    }

    const body = await request.json();
    const { code, action } = body;

    if (!code || typeof code !== 'string' || code.length !== 7) {
      return NextResponse.json({ error: '无效的口令' }, { status: 400 });
    }

    const db = await getDb();

    // 查找口令
    const codeResult = await db.execute(`
      SELECT sc.*, u.username as creator_username, u.avatar as creator_avatar
      FROM share_codes sc
      LEFT JOIN users u ON sc.creator_id = u.id
      WHERE sc.code = '${code.toUpperCase()}' AND sc.status = 'active'
    `);

    if (codeResult.rows.length === 0) {
      return NextResponse.json({ error: '口令不存在或已失效' }, { status: 404 });
    }

    const shareCode = codeResult.rows[0] as unknown as ShareCodeRow & { creator_username: string; creator_avatar: string };

    // 检查是否过期
    if (shareCode.expires_at && new Date(shareCode.expires_at) < new Date()) {
      return NextResponse.json({ error: '口令已过期' }, { status: 400 });
    }

    // 检查使用次数
    if (shareCode.current_uses >= shareCode.max_uses) {
      return NextResponse.json({ error: '口令已达到使用上限' }, { status: 400 });
    }

    // 检查是否已经兑换过
    const redemptionCheck = await db.execute(`
      SELECT id FROM share_code_redemptions 
      WHERE share_code_id = ${shareCode.id} AND redeemer_id = ${parseInt(userId)}
    `);

    const alreadyRedeemed = redemptionCheck.rows.length > 0;

    // 查询模式 - 只返回口令信息，不执行兑换
    if (action === 'query') {
      const isOwnCode = shareCode.creator_id === parseInt(userId);
      
      // 获取口令类型描述
      let typeLabel = '未知类型';
      let typeDescription = '';
      
      switch (shareCode.type) {
        case 'payment':
          typeLabel = '收付款口令';
          typeDescription = `支付 ${shareCode.fire_coins_amount > 0 ? shareCode.fire_coins_amount + ' 火币' : ''}${shareCode.fire_coins_amount > 0 && shareCode.contribution_points_amount > 0 ? ' + ' : ''}${shareCode.contribution_points_amount > 0 ? shareCode.contribution_points_amount + ' 贡献点' : ''} 给口令创建者`;
          break;
        case 'post_share':
          typeLabel = '分享帖子';
          typeDescription = '查看分享的帖子';
          break;
        case 'announcement_share':
          typeLabel = '分享公告';
          typeDescription = '查看分享的公告';
          break;
        case 'special_content':
          typeLabel = '特殊内容';
          typeDescription = '查看分享的富文本内容';
          break;
        case 'red_packet':
          typeLabel = '红包口令';
          typeDescription = `领取红包（剩余 ${shareCode.red_packet_remaining || 0}/${shareCode.red_packet_count || 0} 个）`;
          break;
      }

      return NextResponse.json({
        success: true,
        shareCode: {
          id: shareCode.id,
          code: shareCode.code,
          type: shareCode.type,
          typeLabel,
          typeDescription,
          fire_coins_amount: shareCode.fire_coins_amount,
          contribution_points_amount: shareCode.contribution_points_amount,
          creator_username: shareCode.creator_username,
          creator_avatar: shareCode.creator_avatar,
          description: shareCode.description,
          max_uses: shareCode.max_uses,
          current_uses: shareCode.current_uses,
          alreadyRedeemed,
          isOwnCode,
          target_type: shareCode.target_type,
          target_id: shareCode.target_id,
          red_packet_remaining: shareCode.red_packet_remaining,
          red_packet_count: shareCode.red_packet_count,
        },
      });
    }

    // 兑换模式
    if (alreadyRedeemed && shareCode.type !== 'special_content') {
      return NextResponse.json({ error: '您已经使用过此口令' }, { status: 400 });
    }

    // 不能兑换自己创建的口令（红包和特殊内容除外）
    if (shareCode.creator_id === parseInt(userId) && shareCode.type !== 'special_content') {
      return NextResponse.json({ error: '不能使用自己创建的口令' }, { status: 400 });
    }

    // 根据口令类型处理
    if (shareCode.type === 'payment') {
      // 收款口令 - 执行转账
      const fireCoinsAmount = shareCode.fire_coins_amount;
      const contributionPointsAmount = shareCode.contribution_points_amount;

      if (fireCoinsAmount <= 0 && contributionPointsAmount <= 0) {
        return NextResponse.json({ error: '口令金额无效' }, { status: 400 });
      }

      // 检查余额
      const balanceCheck = await db.execute(`
        SELECT fire_coins, contribution_points FROM users WHERE id = ${parseInt(userId)}
      `);

      if (balanceCheck.rows.length === 0) {
        return NextResponse.json({ error: '用户不存在' }, { status: 404 });
      }

      const balance = balanceCheck.rows[0] as { fire_coins: number; contribution_points: number };

      if (fireCoinsAmount > 0 && balance.fire_coins < fireCoinsAmount) {
        return NextResponse.json({ error: `火币余额不足，需要 ${fireCoinsAmount} 火币` }, { status: 400 });
      }

      if (contributionPointsAmount > 0 && balance.contribution_points < contributionPointsAmount) {
        return NextResponse.json({ error: `贡献点余额不足，需要 ${contributionPointsAmount} 贡献点` }, { status: 400 });
      }

      // 执行转账
      const drizzleDb = await getDb();
      await drizzleDb.transaction(async (tx: any) => {
        if (fireCoinsAmount > 0) {
          await tx.update(users)
            .set({ fireCoins: sql`${users.fireCoins} - ${fireCoinsAmount}` })
            .where(eq(users.id, parseInt(userId)));

          await tx.insert(pointHistories).values({
            userId: parseInt(userId),
            points: -fireCoinsAmount,
            type: 'spend',
            reason: `口令付款: ${fireCoinsAmount} 火币`,
          });

          await tx.update(users)
            .set({ fireCoins: sql`${users.fireCoins} + ${fireCoinsAmount}` })
            .where(eq(users.id, shareCode.creator_id));

          await tx.insert(pointHistories).values({
            userId: shareCode.creator_id,
            points: fireCoinsAmount,
            type: 'earn',
            reason: `口令收款: ${fireCoinsAmount} 火币`,
          });
        }

        if (contributionPointsAmount > 0) {
          await tx.update(users)
            .set({ contributionPoints: sql`${users.contributionPoints} - ${contributionPointsAmount}` })
            .where(eq(users.id, parseInt(userId)));

          await tx.insert(pointHistories).values({
            userId: parseInt(userId),
            points: -contributionPointsAmount,
            type: 'spend',
            reason: `口令付款: ${contributionPointsAmount} 贡献点`,
          });

          await tx.update(users)
            .set({ contributionPoints: sql`${users.contributionPoints} + ${contributionPointsAmount}` })
            .where(eq(users.id, shareCode.creator_id));

          await tx.insert(pointHistories).values({
            userId: shareCode.creator_id,
            points: contributionPointsAmount,
            type: 'earn',
            reason: `口令收款: ${contributionPointsAmount} 贡献点`,
          });
        }

        await tx.execute(`
          INSERT INTO share_code_redemptions (share_code_id, redeemer_id, fire_coins_transferred, contribution_points_transferred)
          VALUES (${shareCode.id}, ${parseInt(userId)}, ${fireCoinsAmount}, ${contributionPointsAmount})
        `);

        await tx.execute(`
          UPDATE share_codes SET current_uses = current_uses + 1 WHERE id = ${shareCode.id}
        `);
      });

      return NextResponse.json({
        success: true,
        message: `付款成功${fireCoinsAmount > 0 ? ` -${fireCoinsAmount} 火币` : ''}${contributionPointsAmount > 0 ? ` -${contributionPointsAmount} 贡献点` : ''}`,
        type: 'payment',
      });

    } else if (shareCode.type === 'post_share' || shareCode.type === 'announcement_share') {
      // 分享口令 - 记录并跳转
      await db.execute(`
        INSERT INTO share_code_redemptions (share_code_id, redeemer_id)
        VALUES (${shareCode.id}, ${parseInt(userId)})
      `);

      await db.execute(`
        UPDATE share_codes SET current_uses = current_uses + 1 WHERE id = ${shareCode.id}
      `);

      const targetType = shareCode.type === 'post_share' ? 'post' : 'announcement';
      return NextResponse.json({
        success: true,
        type: shareCode.type,
        targetType,
        targetInfo: {
          type: targetType,
          id: shareCode.target_id,
        },
        message: shareCode.type === 'post_share' ? '正在跳转到帖子...' : '正在跳转到公告...',
      });

    } else if (shareCode.type === 'special_content') {
      // 特殊内容口令 - 返回内容
      return NextResponse.json({
        success: true,
        type: 'special_content',
        content: {
          html: shareCode.content_html || '',
          markdown: shareCode.content_markdown || '',
          text: shareCode.content_text || '',
        },
        message: '内容加载成功',
      });

    } else if (shareCode.type === 'red_packet') {
      // 红包口令 - 随机分配
      if (alreadyRedeemed) {
        return NextResponse.json({ error: '您已经领取过此红包' }, { status: 400 });
      }

      const remaining = shareCode.red_packet_remaining || 0;
      const remainingCount = (shareCode.red_packet_count || 0) - (shareCode.current_uses || 0);

      if (remaining <= 0 || remainingCount <= 0) {
        return NextResponse.json({ error: '红包已领完' }, { status: 400 });
      }

      // 微信红包算法：随机金额，保证最少给后面的人留 1 单位
      let amount: number;
      if (remainingCount === 1) {
        amount = remaining;
      } else {
        const maxAmount = Math.max(1, Math.floor(remaining / remainingCount * 2));
        amount = Math.max(1, Math.floor(Math.random() * maxAmount) + 1);
        amount = Math.min(amount, remaining - (remainingCount - 1));
      }

      // 确定红包类型（火币或贡献点）
      const isFireCoins = shareCode.fire_coins_amount > 0;
      const currencyName = isFireCoins ? '火币' : '贡献点';

      const drizzleDb = await getDb();
      await drizzleDb.transaction(async (tx: any) => {
        if (isFireCoins) {
          await tx.update(users)
            .set({ fireCoins: sql`${users.fireCoins} + ${amount}` })
            .where(eq(users.id, parseInt(userId)));

          await tx.insert(pointHistories).values({
            userId: parseInt(userId),
            points: amount,
            type: 'earn',
            reason: `红包口令: +${amount} 火币`,
          });
        } else {
          await tx.update(users)
            .set({ contributionPoints: sql`${users.contributionPoints} + ${amount}` })
            .where(eq(users.id, parseInt(userId)));

          await tx.insert(pointHistories).values({
            userId: parseInt(userId),
            points: amount,
            type: 'earn',
            reason: `红包口令: +${amount} 贡献点`,
          });
        }

        await tx.execute(`
          INSERT INTO share_code_redemptions (share_code_id, redeemer_id, fire_coins_transferred, contribution_points_transferred)
          VALUES (${shareCode.id}, ${parseInt(userId)}, ${isFireCoins ? amount : 0}, ${!isFireCoins ? amount : 0})
        `);

        await tx.execute(`
          UPDATE share_codes SET current_uses = current_uses + 1, red_packet_remaining = red_packet_remaining - ${amount} WHERE id = ${shareCode.id}
        `);
      });

      return NextResponse.json({
        success: true,
        type: 'red_packet',
        message: `恭喜获得 ${amount} ${currencyName}！`,
        amount,
        currency: currencyName,
      });
    }

    return NextResponse.json({ error: '未知的口令类型' }, { status: 400 });
  } catch (error: any) {
    console.error('兑换口令失败:', error);
    return NextResponse.json({ error: '兑换口令失败' }, { status: 500 });
  }
}
