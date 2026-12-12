import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureAllTables } from '@/app/api/lib/ensure-tables';
import { requireAdmin } from '@/lib/security';
import { Validator } from '@/lib/security';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await ensureAllTables();

    const { id: userId } = await params;

    // 使用统一的 JWT 管理员验证
    const db = await getDb();
    const adminCheck = await requireAdmin(db, request.headers.get('authorization'));
    if (adminCheck.error || !adminCheck.user) {
      return NextResponse.json(
        { error: adminCheck.error || '需要管理员权限' },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { action, banReason } = body;

    if (!action || !['ban', 'unban'].includes(action)) {
      return NextResponse.json(
        { error: '缺少操作类型（ban/unban）' },
        { status: 400 }
      );
    }

    if (action === 'ban' && !banReason) {
      return NextResponse.json(
        { error: '封禁时必须填写封禁理由' },
        { status: 400 }
      );
    }

    const targetUserId = parseInt(userId);
    if (!Validator.isPositiveInteger(targetUserId)) {
      return NextResponse.json(
        { error: '无效的用户ID' },
        { status: 400 }
      );
    }

    // 获取目标用户信息
    const userResult = await db.execute(
      `SELECT id, email FROM users WHERE id = ${targetUserId}`
    );

    if (!userResult || userResult.rows.length === 0) {
      return NextResponse.json(
        { error: '用户不存在' },
        { status: 404 }
      );
    }

    const targetUser = userResult.rows[0] as { id: number; email: string };

    // 不能封禁自己
    if (targetUser.id === adminCheck.user.id) {
      return NextResponse.json(
        { error: '不能对自己执行此操作' },
        { status: 400 }
      );
    }

    // 执行封禁/解封操作
    if (action === 'ban') {
      const safeReason = Validator.sanitizeString(banReason || '违反社区规定');
      await db.execute(
        `UPDATE users 
         SET ban_status = 'banned', 
             ban_reason = '${safeReason.replace(/'/g, "''")}',
             updated_at = NOW()
         WHERE id = ${targetUserId}`
      );
    } else if (action === 'unban') {
      await db.execute(
        `UPDATE users 
         SET ban_status = 'active', 
             ban_reason = NULL,
             updated_at = NOW()
         WHERE id = ${targetUserId}`
      );
    }

    return NextResponse.json({
      success: true,
      message: action === 'ban' ? '用户已封禁' : '用户已解封',
    });
  } catch (error) {
    console.error('封禁/解封用户失败:', error);
    return NextResponse.json(
      { error: '操作失败' },
      { status: 500 }
    );
  }
}
