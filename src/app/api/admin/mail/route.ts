import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { ensureAllTables } from '@/app/api/lib/ensure-tables';
import { ADMIN_EMAILS } from '@/app/config/admin-emails';

export const dynamic = 'force-dynamic';

// GET - 获取邮件列表（管理员）
export async function GET(request: NextRequest) {
  try {
    await ensureAllTables();
    const authHeader = request.headers.get('Authorization')?.replace('Bearer ', '');
    if (!authHeader) {
      return NextResponse.json({ error: '未登录' }, { status: 401 });
    }

    // 验证管理员身份
    const db = await getDb();
    const userResult = await db.execute(`SELECT email FROM users WHERE id = ${parseInt(authHeader)}`);
    if (userResult.rows.length === 0 || !ADMIN_EMAILS.includes((userResult.rows[0] as { email: string }).email)) {
      return NextResponse.json({ error: '无权限' }, { status: 403 });
    }

    const result = await db.execute(`
      SELECT sm.*, 
        (SELECT COUNT(*) FROM user_mails WHERE mail_id = sm.id) as recipient_count,
        (SELECT COUNT(*) FROM user_mails WHERE mail_id = sm.id AND is_read = true) as read_count,
        (SELECT COUNT(*) FROM user_mails WHERE mail_id = sm.id AND is_claimed = true) as claimed_count
      FROM system_mails sm
      ORDER BY sm.created_at DESC
      LIMIT 50
    `);

    return NextResponse.json({ success: true, mails: result.rows });
  } catch (error: any) {
    console.error('获取邮件列表失败:', error);
    return NextResponse.json({ error: '获取邮件列表失败' }, { status: 500 });
  }
}

// POST - 创建并发送邮件
export async function POST(request: NextRequest) {
  try {
    await ensureAllTables();
    const authHeader = request.headers.get('Authorization')?.replace('Bearer ', '');
    if (!authHeader) {
      return NextResponse.json({ error: '未登录' }, { status: 401 });
    }

    const db = await getDb();
    const userResult = await db.execute(`SELECT email FROM users WHERE id = ${parseInt(authHeader)}`);
    if (userResult.rows.length === 0 || !ADMIN_EMAILS.includes((userResult.rows[0] as { email: string }).email)) {
      return NextResponse.json({ error: '无权限' }, { status: 403 });
    }

    const body = await request.json();
    const {
      title, content, mailType,
      fireCoinsReward, contributionPointsReward,
      claimCondition, conditionTargetType, conditionTargetId,
      referencedPostIds, referencedAnnouncementIds, referencedUserIds,
      targetType, targetUserIds,
    } = body;

    if (!title || !content) {
      return NextResponse.json({ error: '标题和内容不能为空' }, { status: 400 });
    }

    const safeTitle = String(title).replace(/'/g, "''").slice(0, 200);
    const safeContent = String(content).replace(/'/g, "''");
    const safeMailType = mailType || 'normal';
    const safeFireCoins = Math.max(0, parseInt(fireCoinsReward) || 0);
    const safeContributionPoints = Math.max(0, parseInt(contributionPointsReward) || 0);
    const safeClaimCondition = claimCondition || 'none';
    const safeConditionTargetType = conditionTargetType || '';
    const safeConditionTargetId = parseInt(conditionTargetId) || 0;
    const safeTargetType = targetType || 'all';

    const postIdsStr = Array.isArray(referencedPostIds) ? referencedPostIds.join(',') : '';
    const announcementIdsStr = Array.isArray(referencedAnnouncementIds) ? referencedAnnouncementIds.join(',') : '';
    const userIdsStr = Array.isArray(referencedUserIds) ? referencedUserIds.join(',') : '';
    const targetUserIdsStr = Array.isArray(targetUserIds) ? targetUserIds.join(',') : '';

    // 插入邮件
    const insertResult = await db.execute(`
      INSERT INTO system_mails (
        sender_id, title, content, mail_type,
        fire_coins_reward, contribution_points_reward,
        claim_condition, condition_target_type, condition_target_id,
        referenced_post_ids, referenced_announcement_ids, referenced_user_ids,
        target_type, target_user_ids
      ) VALUES (
        ${parseInt(authHeader)}, '${safeTitle}', '${safeContent}', '${safeMailType}',
        ${safeFireCoins}, ${safeContributionPoints},
        '${safeClaimCondition}', '${safeConditionTargetType}', ${safeConditionTargetId},
        '${postIdsStr}', '${announcementIdsStr}', '${userIdsStr}',
        '${safeTargetType}', '${targetUserIdsStr}'
      ) RETURNING id
    `);

    const mailId = insertResult.rows[0]?.id;
    if (!mailId) {
      return NextResponse.json({ error: '创建邮件失败' }, { status: 500 });
    }

    // 分发给目标用户
    let recipientIds: number[] = [];
    if (safeTargetType === 'all') {
      const allUsers = await db.execute(`SELECT id FROM users WHERE ban_status = 'active'`);
      recipientIds = allUsers.rows.map((r: any) => r.id);
    } else if (safeTargetType === 'selected' && targetUserIdsStr) {
      recipientIds = targetUserIdsStr.split(',').map(Number).filter(Boolean);
    }

    // 批量插入 user_mails
    if (recipientIds.length > 0) {
      const batchSize = 100;
      for (let i = 0; i < recipientIds.length; i += batchSize) {
        const batch = recipientIds.slice(i, i + batchSize);
        const values = batch.map(uid => `(${mailId}, ${uid})`).join(',');
        await db.execute(`
          INSERT INTO user_mails (mail_id, user_id) VALUES ${values}
          ON CONFLICT (mail_id, user_id) DO NOTHING
        `);
      }
    }

    return NextResponse.json({
      success: true,
      mailId,
      recipientCount: recipientIds.length,
      message: `邮件已发送给 ${recipientIds.length} 位用户`,
    });
  } catch (error: any) {
    console.error('发送邮件失败:', error);
    return NextResponse.json({ error: '发送邮件失败' }, { status: 500 });
  }
}
