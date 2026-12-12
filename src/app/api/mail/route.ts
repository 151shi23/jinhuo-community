import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { ensureAllTables } from '@/app/api/lib/ensure-tables';
import { users, pointHistories } from '@/storage/database/shared/schema';
import { eq, sql } from 'drizzle-orm';

export const dynamic = 'force-dynamic';

interface UserMailRow {
  id: number;
  mail_id: number;
  user_id: number;
  is_read: boolean;
  is_claimed: boolean;
  fire_coins_reward: number;
  contribution_points_reward: number;
  claim_condition: string;
  condition_target_type: string;
  condition_target_id: number;
}

// GET - 获取用户邮件列表
export async function GET(request: NextRequest) {
  try {
    await ensureAllTables();
    const userId = request.headers.get('Authorization')?.replace('Bearer ', '');
    if (!userId) {
      return NextResponse.json({ error: '未登录' }, { status: 401 });
    }

    const db = await getDb();
    const result = await db.execute(`
      SELECT sm.id, sm.title, sm.content, sm.mail_type, sm.fire_coins_reward, 
        sm.contribution_points_reward, sm.claim_condition, sm.condition_target_type,
        sm.condition_target_id, sm.referenced_post_ids, sm.referenced_announcement_ids,
        sm.referenced_user_ids, sm.sent_at,
        um.is_read, um.is_claimed, um.read_at, um.claimed_at
      FROM user_mails um
      JOIN system_mails sm ON um.mail_id = sm.id
      WHERE um.user_id = ${parseInt(userId)}
      ORDER BY sm.sent_at DESC
      LIMIT 50
    `);

    // 获取未读数量
    const unreadResult = await db.execute(`
      SELECT COUNT(*) as count FROM user_mails 
      WHERE user_id = ${parseInt(userId)} AND is_read = false
    `);

    return NextResponse.json({
      success: true,
      mails: result.rows,
      unreadCount: (unreadResult.rows[0] as { count: number })?.count || 0,
    });
  } catch (error: any) {
    console.error('获取邮件列表失败:', error);
    return NextResponse.json({ error: '获取邮件列表失败' }, { status: 500 });
  }
}

// POST - 标记已读 / 领取奖励
export async function POST(request: NextRequest) {
  try {
    await ensureAllTables();
    const userId = request.headers.get('Authorization')?.replace('Bearer ', '');
    if (!userId) {
      return NextResponse.json({ error: '未登录' }, { status: 401 });
    }

    const body = await request.json();
    const { mailId, action } = body;

    if (!mailId || typeof mailId !== 'number') {
      return NextResponse.json({ error: '无效的邮件ID' }, { status: 400 });
    }

    const db = await getDb();

    // 检查邮件是否属于该用户
    const mailCheck = await db.execute(`
      SELECT um.*, sm.fire_coins_reward, sm.contribution_points_reward, sm.claim_condition,
        sm.condition_target_type, sm.condition_target_id
      FROM user_mails um
      JOIN system_mails sm ON um.mail_id = sm.id
      WHERE um.mail_id = ${mailId} AND um.user_id = ${parseInt(userId)}
    `);

    if (mailCheck.rows.length === 0) {
      return NextResponse.json({ error: '邮件不存在' }, { status: 404 });
    }

    const userMail = mailCheck.rows[0] as unknown as UserMailRow;

    if (action === 'read') {
      if (!userMail.is_read) {
        await db.execute(`
          UPDATE user_mails SET is_read = true, read_at = NOW()
          WHERE mail_id = ${mailId} AND user_id = ${parseInt(userId)}
        `);
      }
      return NextResponse.json({ success: true });
    }

    if (action === 'claim') {
      if (userMail.is_claimed) {
        return NextResponse.json({ error: '奖励已领取' }, { status: 400 });
      }

      // 检查领取条件
      const condition = userMail.claim_condition;
      if (condition && condition !== 'none') {
        let conditionMet = false;

        if (condition === 'viewed') {
          conditionMet = userMail.is_read === true;
        } else if (condition === 'not_viewed') {
          conditionMet = true;
        } else if (condition === 'viewed_announcement' && userMail.condition_target_id) {
          const readCheck = await db.execute(`
            SELECT id FROM announcement_reads 
            WHERE notice_id = ${userMail.condition_target_id} AND user_id = ${parseInt(userId)}
          `);
          conditionMet = readCheck.rows.length > 0;
        } else if (condition === 'viewed_post' && userMail.condition_target_id) {
          const viewCheck = await db.execute(`
            SELECT id FROM post_views 
            WHERE post_id = ${userMail.condition_target_id} AND user_id = ${parseInt(userId)}
          `);
          conditionMet = viewCheck.rows.length > 0;
        }

        if (!conditionMet) {
          const conditionTextMap: Record<string, string> = {
            'viewed': '需要先查看邮件',
            'viewed_announcement': '需要先查看引用的公告',
            'viewed_post': '需要先查看引用的帖子',
          };
          const conditionText = conditionTextMap[condition] || '条件未满足';
          return NextResponse.json({ error: conditionText }, { status: 400 });
        }
      }

      // 发放奖励
      const fireCoins = userMail.fire_coins_reward || 0;
      const contributionPoints = userMail.contribution_points_reward || 0;

      if (fireCoins > 0 || contributionPoints > 0) {
        const drizzleDb = await getDb();
        await drizzleDb.transaction(async (tx: any) => {
          if (fireCoins > 0) {
            await tx.update(users)
              .set({ fireCoins: sql`${users.fireCoins} + ${fireCoins}` })
              .where(eq(users.id, parseInt(userId)));

            await tx.insert(pointHistories).values({
              userId: parseInt(userId),
              points: fireCoins,
              type: 'earn',
              reason: `邮件奖励: ${fireCoins} 火币`,
            });
          }

          if (contributionPoints > 0) {
            await tx.update(users)
              .set({ contributionPoints: sql`${users.contributionPoints} + ${contributionPoints}` })
              .where(eq(users.id, parseInt(userId)));

            await tx.insert(pointHistories).values({
              userId: parseInt(userId),
              points: contributionPoints,
              type: 'earn',
              reason: `邮件奖励: ${contributionPoints} 贡献点`,
            });
          }

          await tx.execute(`
            UPDATE user_mails SET is_claimed = true, claimed_at = NOW()
            WHERE mail_id = ${mailId} AND user_id = ${parseInt(userId)}
          `);
        });
      } else {
        await db.execute(`
          UPDATE user_mails SET is_claimed = true, claimed_at = NOW()
          WHERE mail_id = ${mailId} AND user_id = ${parseInt(userId)}
        `);
      }

      return NextResponse.json({
        success: true,
        message: `领取成功${fireCoins > 0 ? ` +${fireCoins} 火币` : ''}${contributionPoints > 0 ? ` +${contributionPoints} 贡献点` : ''}`,
      });
    }

    return NextResponse.json({ error: '无效的操作' }, { status: 400 });
  } catch (error: any) {
    console.error('邮件操作失败:', error);
    return NextResponse.json({ error: '邮件操作失败' }, { status: 500 });
  }
}
