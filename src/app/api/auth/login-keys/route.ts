export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { ensureAllTables } from '@/app/api/lib/ensure-tables';
import { JWT, Validator } from '@/lib/security';
import { toRows } from '@/lib/db/rows';

export const maxAge = 0;

// 获取当前用户的登录密钥列表
export async function GET(request: NextRequest) {
  try {
    await ensureAllTables();

    const authHeader = request.headers.get('authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return NextResponse.json({ error: '未登录' }, { status: 401 });
    }
    let payload;
    try {
      payload = await JWT.verify(authHeader.slice(7));
    } catch {
      return NextResponse.json({ error: '登录已过期' }, { status: 401 });
    }
    if (!payload) {
      return NextResponse.json({ error: '登录已过期' }, { status: 401 });
    }
    const userId = typeof payload.userId === 'number' ? payload.userId : parseInt(String(payload.userId));
    if (!Validator.isPositiveInteger(userId)) {
      return NextResponse.json({ error: '无效的用户' }, { status: 401 });
    }

    const db = await getDb();
    const rows = toRows(
      await db.execute(`
      SELECT id, user_key, system_key, label, is_active, created_at, last_used_at
      FROM login_keys
      WHERE user_id = ${userId}
      ORDER BY created_at DESC
    `)
    ) as any[];

    return NextResponse.json({
      success: true,
      keys: rows.map((row) => ({
        id: row.id,
        // 密钥归本人所有：5位登录密钥与4位系统密钥均对本人可见，可随时查看
        userKey: row.user_key,
        systemKey: row.system_key,
        label: row.label || '登录密钥',
        isActive: row.is_active,
        createdAt: row.created_at,
        lastUsedAt: row.last_used_at,
      })),
    });
  } catch (error) {
    console.error('获取登录密钥列表失败:', error);
    return NextResponse.json({ error: '获取登录密钥列表失败' }, { status: 500 });
  }
}

// 创建新的登录密钥（5位自定义 + 系统随机生成4位，系统密钥仅返回一次）
export async function POST(request: NextRequest) {
  try {
    await ensureAllTables();

    const authHeader = request.headers.get('authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return NextResponse.json({ error: '未登录' }, { status: 401 });
    }
    let payload;
    try {
      payload = await JWT.verify(authHeader.slice(7));
    } catch {
      return NextResponse.json({ error: '登录已过期' }, { status: 401 });
    }
    if (!payload) {
      return NextResponse.json({ error: '登录已过期' }, { status: 401 });
    }
    const userId = typeof payload.userId === 'number' ? payload.userId : parseInt(String(payload.userId));
    if (!Validator.isPositiveInteger(userId)) {
      return NextResponse.json({ error: '无效的用户' }, { status: 401 });
    }

    const body = await request.json();
    const userKey = String(body?.userKey ?? '').trim();

    if (!/^\d{5}$/.test(userKey)) {
      return NextResponse.json({ error: '登录密钥必须是5位数字' }, { status: 400 });
    }

    const db = await getDb();

    // 限制每人最多 5 个密钥
    const countRows = (await db.execute(`
      SELECT COUNT(*)::int AS count FROM login_keys WHERE user_id = ${userId}
    `)) as unknown as any[];
    if ((countRows[0]?.count ?? 0) >= 5) {
      return NextResponse.json({ error: '最多只能设置5个登录密钥，请先删除不用的密钥' }, { status: 400 });
    }

    // 同一用户的自定义密钥不可重复
    const dupRows = (await db.execute(`
      SELECT id FROM login_keys WHERE user_id = ${userId} AND user_key = '${userKey}'
    `)) as unknown as any[];
    if (dupRows.length > 0) {
      return NextResponse.json({ error: '该登录密钥已存在，请换一个' }, { status: 400 });
    }

    // 系统随机生成的4位密钥（仅创建时返回一次）
    const systemKey = String(Math.floor(1000 + Math.random() * 9000));

    const result: any = await db.execute(`
      INSERT INTO login_keys (user_id, user_key, system_key, label)
      VALUES (${userId}, '${userKey}', '${systemKey}', '登录密钥')
      RETURNING id
    `);
    const id = Array.isArray(result) ? result[0]?.id : result.rows?.[0]?.id;

    return NextResponse.json({
      success: true,
      key: {
        id,
        userKey,
        systemKey,
        label: '登录密钥',
      },
      notice: '系统密钥已生成。可在登录密钥列表中随时查看，请妥善保管。',
    });
  } catch (error) {
    console.error('创建登录密钥失败:', error);
    return NextResponse.json({ error: '创建登录密钥失败' }, { status: 500 });
  }
}
