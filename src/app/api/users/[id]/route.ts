export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureAllTables } from '@/app/api/lib/ensure-tables';
import { resolveRequestAuth, maskEmail } from '@/lib/security';
import { ADMIN_EMAILS } from '@/app/config/admin-emails';

/**
 * 获取指定用户的信息
 * 
 * 安全加固：
 * - 未认证的网页端请求：邮箱脱敏，隐藏 isAdmin/isTechSupport
 * - 已认证请求或软件端请求：返回完整数据（向后兼容）
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await ensureAllTables();

    const { id } = await params;
    const userId = parseInt(id);

    if (isNaN(userId)) {
      return NextResponse.json({ error: '无效的用户ID' }, { status: 400 });
    }

    const db = await getDb();

    // 解析请求认证状态（双轨制：JWT + 旧版 userId）
    const auth = await resolveRequestAuth(request);

    // 判断请求者是否在查看自己的信息
    const isSelf = auth.authenticated && auth.userId === userId;

    // 软件端或已认证用户可获取完整数据
    const returnFullData = isSelf || auth.isSoftware || (auth.authenticated && auth.method === 'jwt');

    // 获取用户基本信息
    const userResult = await db.execute(
      `SELECT id, email, username, bio, experience, created_at FROM users WHERE id = ${userId}`
    );

    if (userResult.rows.length === 0) {
      return NextResponse.json({ error: '用户不存在' }, { status: 404 });
    }

    const user = userResult.rows[0] as any;

    // 获取用户发布的帖子数量
    const postsCountResult = await db.execute(
      `SELECT COUNT(*) as count FROM posts WHERE user_id = ${userId} AND status = 'approved'`
    );

    // 获取用户发布的评论数量
    const commentsCountResult = await db.execute(
      `SELECT COUNT(*) as count FROM post_comments WHERE user_id = ${userId}`
    );

    // 判断是否是管理员
    const isAdmin = ADMIN_EMAILS.includes(user.email);

    // 判断是否是技术支持
    const isTechSupportEmails = ['techsupport@example.com'];
    const isTechSupport = isTechSupportEmails.includes(user.email);

    // 构建响应：根据认证状态决定是否脱敏
    const displayEmail = returnFullData ? user.email : maskEmail(user.email);

    return NextResponse.json({
      success: true,
      user: {
        id: user.id,
        email: displayEmail,
        username: user.username || null,
        displayName: user.username || user.email.split('@')[0],
        bio: user.bio || null,
        experience: user.experience || 0,
        createdAt: user.created_at,
        isMascot: user.email === 'mascot@example.com',
        // 安全加固：未认证的网页端请求不暴露管理员/技术支持身份
        isAdmin: returnFullData ? isAdmin : undefined,
        isTechSupport: returnFullData ? isTechSupport : undefined,
      },
      stats: {
        posts: parseInt(String(postsCountResult.rows[0].count || '0')),
        comments: parseInt(String(commentsCountResult.rows[0].count || '0')),
      },
    });
  } catch (error) {
    console.error('获取用户信息失败:', error);
    return NextResponse.json(
      { error: '获取用户信息失败' },
      { status: 500 }
    );
  }
}
