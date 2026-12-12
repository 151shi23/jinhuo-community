export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureAllTables } from '@/app/api/lib/ensure-tables';
import { ADMIN_EMAILS } from '@/app/config/admin-emails';

// 验证管理员权限（通过请求头中的用户邮箱）
async function verifyAdmin(request: NextRequest): Promise<{ authorized: boolean; error?: string }> {
  const adminEmail = request.headers.get('x-admin-email');
  
  if (!adminEmail) {
    return { authorized: false, error: '未提供认证信息' };
  }
  
  if (!ADMIN_EMAILS.includes(adminEmail)) {
    return { authorized: false, error: '无权限访问' };
  }
  
  return { authorized: true };
}

export async function GET(request: NextRequest) {
  try {
    // 验证权限
    const auth = await verifyAdmin(request);
    if (!auth.authorized) {
      return NextResponse.json(
        { error: auth.error },
        { status: 403 }
      );
    }

    await ensureAllTables();

    const db = await getDb();

    // 检查审核员表是否存在
    const checkTableResult = await db.execute(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables
        WHERE table_schema = 'public'
        AND table_name = 'moderators'
      );
    `);

    const tableExists = checkTableResult?.rows?.[0]?.exists;

    if (!tableExists) {
      return NextResponse.json({
        success: true,
        moderators: [],
      });
    }

    // 获取所有审核员
    const result = await db.execute(
      `SELECT m.*, u.email as moderator_email, u.username
       FROM moderators m
       LEFT JOIN users u ON m.user_id = u.id
       ORDER BY m.created_at DESC`
    );

    const moderators = (result?.rows || []).map((mod: any) => ({
      id: mod.id,
      userId: mod.user_id,
      email: mod.moderator_email,
      username: mod.username || mod.moderator_email?.split('@')[0],
      createdAt: new Date(mod.created_at).toLocaleString('zh-CN'),
    }));

    return NextResponse.json({
      success: true,
      moderators,
    });
  } catch (error) {
    console.error('获取审核员列表失败:', error);
    return NextResponse.json(
      { error: '获取审核员列表失败' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    await ensureAllTables();

    const body = await request.json();
    const { email, adminId } = body;

    if (!email || !adminId) {
      return NextResponse.json(
        { error: '缺少必要参数' },
        { status: 400 }
      );
    }

    const db = await getDb();

    // 验证操作者是否是管理员
    const adminResult = await db.execute(
      `SELECT email FROM users WHERE id = ${adminId}`
    );

    if (!adminResult || adminResult.rows.length === 0) {
      return NextResponse.json(
        { error: '操作者不存在' },
        { status: 404 }
      );
    }

    const adminEmail = adminResult.rows[0].email as string;

    if (!ADMIN_EMAILS.includes(adminEmail)) {
      return NextResponse.json(
        { error: '只有管理员可以添加审核员' },
        { status: 403 }
      );
    }

    // 检查用户是否存在
    const userResult = await db.execute(
      `SELECT id, email FROM users WHERE email = '${email}'`
    );

    if (!userResult || userResult.rows.length === 0) {
      return NextResponse.json(
        { error: '用户不存在' },
        { status: 404 }
      );
    }

    const user = userResult.rows[0] as any;

    // 检查该用户是否已经是管理员
    if (ADMIN_EMAILS.includes(user.email)) {
      return NextResponse.json(
        { error: '该用户是管理员，无需添加为审核员' },
        { status: 400 }
      );
    }

    // 检查该用户是否已经是审核员
    const checkModerator = await db.execute(
      `SELECT id FROM moderators WHERE user_id = ${user.id}`
    );

    if (checkModerator.rows.length > 0) {
      return NextResponse.json(
        { error: '该用户已经是审核员' },
        { status: 400 }
      );
    }

    // 添加审核员
    await db.execute(
      `INSERT INTO moderators (user_id, user_email, created_by)
       VALUES (${user.id}, '${user.email}', ${adminId})`
    );

    return NextResponse.json({
      success: true,
      message: '添加审核员成功',
    });
  } catch (error) {
    console.error('添加审核员失败:', error);
    return NextResponse.json(
      { error: '添加审核员失败' },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    await ensureAllTables();

    const body = await request.json();
    const { moderatorId, adminId } = body;

    if (!moderatorId || !adminId) {
      return NextResponse.json(
        { error: '缺少必要参数' },
        { status: 400 }
      );
    }

    const db = await getDb();

    // 验证操作者是否是管理员
    const adminResult = await db.execute(
      `SELECT email FROM users WHERE id = ${adminId}`
    );

    if (!adminResult || adminResult.rows.length === 0) {
      return NextResponse.json(
        { error: '操作者不存在' },
        { status: 404 }
      );
    }

    const adminEmail = adminResult.rows[0].email as string;

    if (!ADMIN_EMAILS.includes(adminEmail)) {
      return NextResponse.json(
        { error: '只有管理员可以删除审核员' },
        { status: 403 }
      );
    }

    // 删除审核员
    await db.execute(
      `DELETE FROM moderators WHERE id = ${moderatorId}`
    );

    return NextResponse.json({
      success: true,
      message: '删除审核员成功',
    });
  } catch (error) {
    console.error('删除审核员失败:', error);
    return NextResponse.json(
      { error: '删除审核员失败' },
      { status: 500 }
    );
  }
}
