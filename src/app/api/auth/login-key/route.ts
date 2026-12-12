import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { ensureAllTables } from '@/app/api/lib/ensure-tables';
import { JWT } from '@/lib/security';
import { toRows } from '@/lib/db/rows';

export const maxAge = 0;

// 使用 登录密钥（5位自定义）+ 系统密钥（4位随机）登录
export async function POST(request: NextRequest) {
  try {
    await ensureAllTables();

    const body = await request.json();
    const email = String(body?.email ?? '').trim().toLowerCase();
    const userKey = String(body?.userKey ?? '').trim();
    const systemKey = String(body?.systemKey ?? '').trim();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: '请输入有效的邮箱地址' }, { status: 400 });
    }
    if (!/^\d{5}$/.test(userKey)) {
      return NextResponse.json({ error: '登录密钥必须是5位数字' }, { status: 400 });
    }
    if (!/^\d{4}$/.test(systemKey)) {
      return NextResponse.json({ error: '系统密钥必须是4位数字' }, { status: 400 });
    }

    const db = await getDb();
    const userRows = toRows(
      await db.execute(`
      SELECT id, email, username, avatar, ban_status
      FROM users
      WHERE LOWER(email) = '${email.replace(/'/g, "''")}'
    `)
    ) as any[];
    const user = userRows[0];

    if (!user) {
      return NextResponse.json({ error: '邮箱或密钥错误' }, { status: 401 });
    }
    if (user.ban_status === 'banned') {
      return NextResponse.json({ error: '该账号已被封禁，无法登录' }, { status: 403 });
    }

    const keyRows = toRows(
      await db.execute(`
      SELECT id, user_id, user_key, system_key, is_active
      FROM login_keys
      WHERE user_id = ${user.id}
        AND user_key = '${userKey}'
        AND system_key = '${systemKey}'
        AND is_active = true
    `)
    ) as any[];
    const keyRow = keyRows[0];

    if (!keyRow) {
      return NextResponse.json({ error: '邮箱或密钥错误' }, { status: 401 });
    }

    await db.execute(`
      UPDATE login_keys SET last_used_at = CURRENT_TIMESTAMP WHERE id = ${keyRow.id}
    `);

    const token = await JWT.sign({ userId: user.id, email: user.email });

    return NextResponse.json({
      success: true,
      token,
      user: {
        token,
        id: user.id,
        email: user.email,
        username: user.username,
        avatar: user.avatar,
      },
    });
  } catch (error) {
    console.error('密钥登录失败:', error);
    return NextResponse.json({ error: '密钥登录失败' }, { status: 500 });
  }
}
