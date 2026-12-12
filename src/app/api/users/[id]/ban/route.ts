import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureAllTables } from '../../../lib/ensure-tables';
import { requireAdmin } from '@/lib/security';
import { ADMIN_EMAILS } from '@/app/config/admin-emails';
import { Validator } from '@/lib/security';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await ensureAllTables();

    const db = await getDb();

    // 使用统一的 JWT 管理员验证
    const adminCheck = await requireAdmin(db, request.headers.get('authorization'));
    if (adminCheck.error || !adminCheck.user) {
      return NextResponse.json({ error: adminCheck.error || '需要管理员权限' }, { status: 403 });
    }

    const { id: userId } = await params;
    const { reason } = await request.json();

    if (!reason || reason.trim() === '') {
      return NextResponse.json({ error: '封禁理由不能为空' }, { status: 400 });
    }

    const targetUserId = parseInt(userId);
    if (!Validator.isPositiveInteger(targetUserId)) {
      return NextResponse.json({ error: '无效的用户ID' }, { status: 400 });
    }

    // 检查用户是否存在
    const userResult = await db.execute(
      `SELECT id, email, ban_status FROM users WHERE id = ${targetUserId}`
    );

    if (!userResult || userResult.rows.length === 0) {
      return NextResponse.json({ error: '用户不存在' }, { status: 404 });
    }

    const userData = userResult.rows[0] as { id: number; email: string; ban_status: string };

    // 管理员不能被封禁
    if (ADMIN_EMAILS.includes(userData.email)) {
      return NextResponse.json({ error: '管理员账号不能被封禁' }, { status: 400 });
    }

    // 不能封禁自己
    if (userData.id === adminCheck.user.id) {
      return NextResponse.json({ error: '不能对自己执行此操作' }, { status: 400 });
    }

    // 检查用户是否已经被封禁
    if (userData.ban_status === 'banned') {
      return NextResponse.json({ error: '用户已被封禁' }, { status: 400 });
    }

    const escapedReason = Validator.sanitizeString(reason);
    await db.execute(`
      UPDATE users
      SET ban_status = 'banned', ban_reason = '${escapedReason}', updated_at = NOW()
      WHERE id = ${targetUserId}
    `);

    return NextResponse.json({
      message: '用户已封禁',
      userId: targetUserId,
      email: userData.email,
      banReason: reason
    }, { status: 200 });
  } catch (error) {
    console.error('封禁用户失败:', error);
    return NextResponse.json({ error: '封禁用户失败' }, { status: 500 });
  }
}
