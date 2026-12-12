export const dynamic = 'force-dynamic';

/**
 * 管理员 - App 接入凭证管理
 *
 * GET    /api/admin/app-clients        列出全部客户端（含明文 secret，仅管理员）
 * POST   /api/admin/app-clients        创建新客户端 { name }
 * PATCH  /api/admin/app-clients        { id, action: 'enable' | 'disable' | 'reset_secret' }
 */

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { toRows } from '@/lib/db/rows';
import { requireAdmin } from '@/lib/security';
import { ensureActivationTables } from '@/app/api/lib/ensure-activation-tables';
import { generateAppCredentials } from '@/lib/activation/core';

async function guard(request: NextRequest) {
  const db = await getDb();
  await ensureActivationTables();
  const result = await requireAdmin(db, request.headers.get('authorization'));
  if (result.error || !result.user) {
    return { db, error: result.error || '需要管理员权限' };
  }
  return { db, admin: result.user, error: null };
}

// ==================== GET: 列表 ====================
export async function GET(request: NextRequest) {
  try {
    const { db, error } = await guard(request);
    if (error) return NextResponse.json({ error }, { status: 403 });

    const rows = toRows(
      await db.execute(
        `SELECT id, app_id, app_secret, name, status,
                TO_CHAR(created_at, 'YYYY-MM-DD HH24:MI') AS created_at
         FROM app_clients ORDER BY id ASC LIMIT 50`
      )
    );
    return NextResponse.json({ success: true, clients: rows });
  } catch (e) {
    console.error('[admin-app-clients] 查询失败:', e);
    return NextResponse.json({ error: '查询失败' }, { status: 500 });
  }
}

// ==================== POST: 创建 ====================
export async function POST(request: NextRequest) {
  try {
    const { db, error } = await guard(request);
    if (error) return NextResponse.json({ error }, { status: 403 });

    const body = await request.json().catch(() => ({}));
    const rawName = typeof body.name === 'string' ? body.name.trim().slice(0, 100) : '';
    const name = rawName.replace(/'/g, "''") || '未命名应用';

    const { appId, appSecret } = generateAppCredentials();
    const inserted = await db.execute(
      `INSERT INTO app_clients (app_id, app_secret, name) VALUES ('${appId}', '${appSecret}', '${name}') RETURNING id`
    );
    const newId = inserted?.rows?.[0]?.id ?? null;

    return NextResponse.json({
      success: true,
      client: { id: newId, app_id: appId, app_secret: appSecret, name: rawName || '未命名应用', status: 'active' },
      message: '创建成功，请立即保存 APP_SECRET（泄露后可重置）',
    });
  } catch (e) {
    console.error('[admin-app-clients] 创建失败:', e);
    return NextResponse.json({ error: '创建失败' }, { status: 500 });
  }
}

// ==================== PATCH: 启停 / 重置密钥 ====================
export async function PATCH(request: NextRequest) {
  try {
    const { db, error } = await guard(request);
    if (error) return NextResponse.json({ error }, { status: 403 });

    const body = await request.json().catch(() => ({}));
    const id = parseInt(String(body.id), 10);
    if (!Number.isFinite(id) || id <= 0) {
      return NextResponse.json({ error: '无效的客户端 ID' }, { status: 400 });
    }
    const action = String(body.action || '');

    if (action === 'enable' || action === 'disable') {
      const status = action === 'enable' ? 'active' : 'disabled';
      await db.execute(`UPDATE app_clients SET status = '${status}' WHERE id = ${id}`);
      return NextResponse.json({ success: true, message: action === 'enable' ? '已启用' : '已禁用' });
    }

    if (action === 'reset_secret') {
      const { appSecret } = generateAppCredentials();
      await db.execute(`UPDATE app_clients SET app_secret = '${appSecret}' WHERE id = ${id}`);
      return NextResponse.json({
        success: true,
        app_secret: appSecret,
        message: '密钥已重置，请更新 App 端配置',
      });
    }

    return NextResponse.json({ error: '不支持的操作' }, { status: 400 });
  } catch (e) {
    console.error('[admin-app-clients] 操作失败:', e);
    return NextResponse.json({ error: '操作失败' }, { status: 500 });
  }
}
