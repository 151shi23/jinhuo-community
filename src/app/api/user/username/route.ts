export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureAllTables } from '@/app/api/lib/ensure-tables';

/**
 * 更新用户昵称
 */
export async function PUT(request: NextRequest) {
  try {
    await ensureAllTables();

    const authHeader = request.headers.get('Authorization');
    if (!authHeader) {
      return NextResponse.json({ error: '未授权' }, { status: 401 });
    }

    const userId = parseInt(authHeader.replace('Bearer ', ''));
    if (isNaN(userId)) {
      return NextResponse.json({ error: '无效的用户ID' }, { status: 401 });
    }

    const body = await request.json();
    const { username } = body;

    if (!username || typeof username !== 'string') {
      return NextResponse.json({ error: '昵称不能为空' }, { status: 400 });
    }

    // 验证昵称长度
    if (username.length < 2 || username.length > 20) {
      return NextResponse.json({ error: '昵称长度应在2-20个字符之间' }, { status: 400 });
    }

    const db = await getDb();

    // 检查昵称是否已被其他用户使用
    const checkUsername = await db.execute(
      `SELECT id FROM users WHERE username = '${username}' AND id != ${userId}`
    );

    if (checkUsername.rows.length > 0) {
      return NextResponse.json({ error: '该昵称已被使用' }, { status: 409 });
    }

    // 更新用户昵称
    await db.execute(
      `UPDATE users SET username = '${username}', updated_at = NOW() WHERE id = ${userId}`
    );

    return NextResponse.json({
      success: true,
      message: '昵称修改成功',
      username,
    });
  } catch (error) {
    console.error('更新昵称失败:', error);
    return NextResponse.json(
      { error: '更新昵称失败' },
      { status: 500 }
    );
  }
}

/**
 * 获取当前用户的昵称
 */
export async function GET(request: NextRequest) {
  try {
    await ensureAllTables();

    const authHeader = request.headers.get('Authorization');
    if (!authHeader) {
      return NextResponse.json({ error: '未授权' }, { status: 401 });
    }

    const userId = parseInt(authHeader.replace('Bearer ', ''));
    if (isNaN(userId)) {
      return NextResponse.json({ error: '无效的用户ID' }, { status: 401 });
    }

    const db = await getDb();

    const result = await db.execute(
      `SELECT username, email FROM users WHERE id = ${userId}`
    );

    if (result.rows.length === 0) {
      return NextResponse.json({ error: '用户不存在' }, { status: 404 });
    }

    const user = result.rows[0];

    return NextResponse.json({
      success: true,
      username: user.username || null,
      email: user.email,
    });
  } catch (error) {
    console.error('获取昵称失败:', error);
    return NextResponse.json(
      { error: '获取昵称失败' },
      { status: 500 }
    );
  }
}
