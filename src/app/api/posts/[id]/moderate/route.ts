import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureAllTables } from '@/app/api/lib/ensure-tables';
import { createNotification } from '@/lib/notifications';
import { ADMIN_EMAILS } from '@/app/config/admin-emails';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await ensureAllTables();

    const { id: postId } = await params;
    const body = await request.json();
    const { action, rejectReason, moderatorId, moderatorEmail } = body;

    if (!action) {
      return NextResponse.json(
        { error: '缺少审核操作类型' },
        { status: 400 }
      );
    }

    if (action === 'reject' && !rejectReason) {
      return NextResponse.json(
        { error: '拒绝时必须填写拒绝理由' },
        { status: 400 }
      );
    }

    if (!moderatorId) {
      return NextResponse.json(
        { error: '缺少审核员信息' },
        { status: 400 }
      );
    }

    const db = await getDb();

    // 获取帖子信息
    const postResult = await db.execute(
      `SELECT p.*, u.email as author_email 
       FROM posts p
       LEFT JOIN users u ON p.user_id = u.id
       WHERE p.id = ${parseInt(postId)}`
    );

    if (!postResult || postResult.rows.length === 0) {
      return NextResponse.json(
        { error: '帖子不存在' },
        { status: 404 }
      );
    }

    const post = postResult.rows[0];

    // 检查帖子状态，只有待审核的帖子才能审核
    if (post.status !== 'pending') {
      return NextResponse.json(
        { error: '该帖子已被审核' },
        { status: 400 }
      );
    }

    // 权限检查
    let canModerate = false;

    // 1. 检查是否是论坛管理员
    if (moderatorEmail && ADMIN_EMAILS.includes(moderatorEmail)) {
      canModerate = true;
    }

    // 2. 检查是否是审核员
    if (!canModerate) {
      const moderatorResult = await db.execute(
        `SELECT id FROM moderators WHERE user_id = ${parseInt(moderatorId)}`
      );
      if (moderatorResult.rows.length > 0) {
        canModerate = true;
      }
    }

    // 3. 检查是否是该帖所属频道的频道管理员或创建者
    if (!canModerate && (post as any).channel_id) {
      const channelAdminResult = await db.execute(
        `SELECT id FROM channel_admins 
         WHERE channel_id = ${(post as any).channel_id} AND user_id = ${parseInt(moderatorId)}`
      );
      if (channelAdminResult.rows.length > 0) {
        canModerate = true;
      }

      // 检查是否是频道创建者
      if (!canModerate) {
        const channelResult = await db.execute(
          `SELECT creator_id FROM channels WHERE id = ${(post as any).channel_id}`
        );
        if ((channelResult.rows[0] as any)?.creator_id === parseInt(moderatorId)) {
          canModerate = true;
        }
      }
    }

    if (!canModerate) {
      return NextResponse.json(
        { error: '没有权限审核此帖子' },
        { status: 403 }
      );
    }

    // 更新帖子状态
    if (action === 'approve') {
      await db.execute(
        `UPDATE posts 
         SET status = 'approved', 
             updated_at = NOW()
         WHERE id = ${parseInt(postId)}`
      );

      // 发送审核通过通知
      await createNotification(
        post.user_id as number,
        'moderation',
        `🎉 恭喜！您的帖子《${post.title}》已通过审核，现在可以正常显示了`,
        parseInt(postId)
      );
    } else if (action === 'reject') {
      await db.execute(
        `UPDATE posts 
         SET status = 'rejected', 
             reject_reason = '${rejectReason.replace(/'/g, "''")}',
             updated_at = NOW()
         WHERE id = ${parseInt(postId)}`
      );

      // 发送审核拒绝通知
      await createNotification(
        post.user_id as number,
        'moderation',
        `❌ 您的帖子《${post.title}》未通过审核。\n原因：${rejectReason}`,
        parseInt(postId)
      );
    } else {
      return NextResponse.json(
        { error: '无效的审核操作' },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      message: action === 'approve' ? '审核通过' : '审核拒绝',
    });
  } catch (error) {
    console.error('帖子审核失败:', error);
    return NextResponse.json(
      { error: '帖子审核失败' },
      { status: 500 }
    );
  }
}
