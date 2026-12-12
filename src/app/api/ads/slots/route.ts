/**
 * 广告位 API
 * GET /api/ads/slots       广告位列表（合并内置注册表说明）
 * PUT /api/ads/slots       更新广告位（管理员：改名/描述/启停）
 */
export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { toRows } from '@/lib/db/rows';
import { ensureAdsTables } from '@/lib/db-init-ads';
import { AD_SLOT_MAP } from '@/lib/ads/slots';
import { Validator } from '@/lib/security';
import { JWT } from '@/lib/security/auth';
import { ADMIN_EMAILS } from '@/app/config/admin-emails';

// GET: 全部广告位（公开，供后台与展示端对齐）
export async function GET() {
  try {
    await ensureAdsTables();
    const db = await getDb();

    const rows = await db.execute(`
      SELECT s.*, COUNT(a.id) AS ad_count
      FROM ad_slots s
      LEFT JOIN ads a ON a.slot_id = s.id AND a.is_active = TRUE
      GROUP BY s.id
      ORDER BY s.id
    `);

    const slots = toRows(rows).map((slot: Record<string, unknown>) => {
      const meta = AD_SLOT_MAP.get(String(slot.id)) ?? null;
      return {
        ...slot,
        // 内置注册表补充说明（后台展示"位置说明"）
        meta_path: meta?.page ?? null,
        meta_device: meta?.device ?? 'all',
        meta_position: meta?.placement ?? 'top',
        meta_desc: meta?.description ?? null,
      };
    });

    return NextResponse.json({
      success: true,
      slots,
      total: slots.length,
    });
  } catch (error) {
    console.error('获取广告位失败:', error);
    return NextResponse.json({ error: '获取广告位失败' }, { status: 500 });
  }
}

// PUT: 更新广告位（管理员）
export async function PUT(request: NextRequest) {
  try {
    const authHeader = request.headers.get('authorization');
    let email: string | null = null;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      try {
        const payload = await JWT.verify(authHeader.slice(7));
        if (payload && typeof payload === 'object' && 'email' in payload) {
          email = String((payload as { email: unknown }).email || '');
        }
      } catch { /* 无效 token */ }
    }
    if (!email) {
      return NextResponse.json({ error: '未登录' }, { status: 401 });
    }

    const isAdmin = ADMIN_EMAILS.includes(email.toLowerCase());
    if (!isAdmin) {
      return NextResponse.json({ error: '无管理员权限' }, { status: 403 });
    }

    const body = await request.json().catch(() => ({}));
    const slotId = Validator.sqlString(String(body?.id ?? ''));
    if (!slotId || slotId === "''") {
      return NextResponse.json({ error: '缺少广告位ID' }, { status: 400 });
    }

    const updates: string[] = [];
    if (body?.name !== undefined) updates.push(`name = ${Validator.sqlString(Validator.sanitizeString(String(body.name)))}`);
    if (body?.description !== undefined) updates.push(`description = ${Validator.sqlString(Validator.sanitizeString(String(body.description)))}`);
    if (body?.is_active !== undefined) updates.push(`is_active = ${body.is_active ? 'TRUE' : 'FALSE'}`);

    if (updates.length === 0) {
      return NextResponse.json({ error: '没有需要更新的字段' }, { status: 400 });
    }

    await ensureAdsTables();
    const db = await getDb();
    await db.execute(`UPDATE ad_slots SET ${updates.join(', ')} WHERE id = ${slotId}`);

    return NextResponse.json({ success: true, message: '广告位已更新' });
  } catch (error) {
    console.error('更新广告位失败:', error);
    return NextResponse.json({ error: '更新广告位失败' }, { status: 500 });
  }
}
