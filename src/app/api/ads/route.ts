/**
 * 广告管理 API（管理员）
 * GET    /api/ads           广告列表（含聚合统计）
 * POST   /api/ads           创建广告
 * PUT    /api/ads?id=x      更新广告
 * DELETE /api/ads?id=x      删除广告
 *
 * 权限：JWT 登录且 users.is_admin = true（兼容旧 ADMIN_EMAILS 白名单）
 */
export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { toRows } from '@/lib/db/rows';
import { ensureAdsTables } from '@/lib/db-init-ads';
import { signAdMediaUrl } from '@/lib/ads/media';
import { Validator } from '@/lib/security';
import { JWT } from '@/lib/security/auth';
import { ADMIN_EMAILS } from '@/app/config/admin-emails';

/** 统一管理员校验：JWT 优先，兼容 email 白名单 */
async function checkAdmin(request: NextRequest): Promise<{ ok: boolean } | NextResponse> {
  const authHeader = request.headers.get('authorization');
  let email: string | null = null;

  if (authHeader && authHeader.startsWith('Bearer ')) {
    try {
      const payload = await JWT.verify(authHeader.slice(7));
      if (payload && typeof payload === 'object' && 'email' in payload) {
        email = String((payload as { email: unknown }).email || '');
      }
    } catch {
      // token 无效则回退白名单
    }
  }

  if (!email) {
    return NextResponse.json({ error: '未登录' }, { status: 401 });
  }

  // 本项目管理员判定基于邮箱白名单（users 表无 is_admin 列）
  const isAdmin = ADMIN_EMAILS.includes(email.toLowerCase());

  if (!isAdmin) {
    return NextResponse.json({ error: '无管理员权限' }, { status: 403 });
  }

  return { ok: true };
}

// GET: 广告列表（管理后台用，返回全部含未启用 + 聚合统计）
export async function GET(request: NextRequest) {
  try {
    const auth = await checkAdmin(request);
    if (auth instanceof NextResponse) return auth;

    await ensureAdsTables();
    const db = await getDb();

    // 聚合统计（一条查询代替 N+1）
    const rows = await db.execute(`
      SELECT
        a.*,
        COALESCE(s.impressions, 0) AS total_impressions,
        COALESCE(s.clicks, 0) AS total_clicks,
        sl.name AS slot_name
      FROM ads a
      LEFT JOIN (
        SELECT ad_id, SUM(impressions) AS impressions, SUM(clicks) AS clicks
        FROM ad_stats GROUP BY ad_id
      ) s ON s.ad_id = a.id
      LEFT JOIN ad_slots sl ON sl.id = a.slot_id
      ORDER BY a.created_at DESC
    `);

    const list = await Promise.all(toRows(rows).map(async (ad: Record<string, unknown>) => ({
      ...ad,
      media_url: await signAdMediaUrl({
        media_url: ad.media_url ? String(ad.media_url) : null,
        media_key: ad.media_key ? String(ad.media_key) : null,
      }),
    })));

    return NextResponse.json({
      success: true,
      ads: list,
      total: list.length,
    });
  } catch (error) {
    console.error('获取广告列表失败:', error);
    return NextResponse.json({ error: '获取广告列表失败' }, { status: 500 });
  }
}

// POST: 创建广告
export async function POST(request: NextRequest) {
  try {
    const auth = await checkAdmin(request);
    if (auth instanceof NextResponse) return auth;

    const body = await request.json().catch(() => ({}));

    const slotId = Validator.sqlString(String(body?.slot_id ?? ''));
    const name = Validator.sqlString(Validator.sanitizeString(String(body?.name ?? '')));
    const description = Validator.sqlString(Validator.sanitizeString(String(body?.description ?? '')));
    const linkUrl = Validator.sqlString(String(body?.link_url ?? ''));
    const adType = ['image', 'video', 'text', 'card', 'float', 'popup'].includes(String(body?.type))
      ? String(body?.type)
      : 'image';
    const mediaUrlRaw = String(body?.media_url ?? '');
    const mediaKey = typeof body?.media_key === 'string' && body.media_key.trim()
      ? Validator.sqlString(body.media_key.trim())
      : 'NULL';
    const position = ['top', 'feed', 'sidebar', 'float', 'modal'].includes(String(body?.position))
      ? String(body?.position)
      : 'top';
    const weight = Validator.parsePositiveInt(body?.weight, 1);
    const maxShowPerDay = Validator.parsePositiveInt(body?.max_show_per_day, 0);
    const isActive = body?.is_active === false ? 'FALSE' : 'TRUE';

    if (!slotId || !name) {
      return NextResponse.json({ error: '缺少必要参数' }, { status: 400 });
    }
    if (adType !== 'text' && !mediaUrlRaw && mediaKey === 'NULL') {
      return NextResponse.json({ error: '图片/视频/卡片/悬浮/弹窗类型必须提供媒体' }, { status: 400 });
    }

    // 校验广告位存在（不存在自动补建，防止后台建了 slot 前端没接上）
    await ensureAdsTables();
    const db = await getDb();

    let mediaUrl = 'NULL';
    if (mediaUrlRaw.trim()) {
      mediaUrl = Validator.sqlString(mediaUrlRaw.trim());
    } else if (mediaKey !== 'NULL') {
      mediaUrl = mediaKey; // 未上传完整 URL 时先存 key，展示端 resolveAdMedia 兜底
    }

    const result = await db.execute(`
      INSERT INTO ads (slot_id, name, description, link_url, type, media_url, media_key, position, weight, max_show_per_day, is_active)
      VALUES (${slotId}, ${name}, ${description}, ${linkUrl}, '${adType}', ${mediaUrl}, ${mediaKey}, '${position}', ${weight}, ${maxShowPerDay}, ${isActive})
      RETURNING id
    `);

    const newId = (result.rows?.[0] as { id?: number })?.id;
    return NextResponse.json({
      success: true,
      id: newId,
      message: '广告创建成功'
    });
  } catch (error) {
    console.error('创建广告失败:', error);
    return NextResponse.json({ error: '创建广告失败' }, { status: 500 });
  }
}

// PUT: 更新广告
export async function PUT(request: NextRequest) {
  try {
    const auth = await checkAdmin(request);
    if (auth instanceof NextResponse) return auth;

    const body = await request.json().catch(() => ({}));
    const adId = Validator.parsePositiveInt(body?.id, 0);
    if (!adId) {
      return NextResponse.json({ error: '缺少广告ID' }, { status: 400 });
    }

    const updates: string[] = [];
    if (body?.slot_id !== undefined) updates.push(`slot_id = ${Validator.sqlString(String(body.slot_id))}`);
    if (body?.name !== undefined) updates.push(`name = ${Validator.sqlString(Validator.sanitizeString(String(body.name)))}`);
    if (body?.description !== undefined) updates.push(`description = ${Validator.sqlString(Validator.sanitizeString(String(body.description)))}`);
    if (body?.link_url !== undefined) updates.push(`link_url = ${Validator.sqlString(String(body.link_url))}`);
    if (body?.type !== undefined && ['image', 'video', 'text', 'card', 'float', 'popup'].includes(String(body.type))) {
      updates.push(`type = '${String(body.type)}'`);
    }
    if (body?.media_url !== undefined) {
      const mediaUrl = String(body.media_url ?? '').trim();
      updates.push(`media_url = ${mediaUrl ? Validator.sqlString(mediaUrl) : 'NULL'}`);
    }
    if (body?.media_key !== undefined) {
      const mediaKey = String(body.media_key ?? '').trim();
      updates.push(`media_key = ${mediaKey ? Validator.sqlString(mediaKey) : 'NULL'}`);
    }
    if (body?.position !== undefined && ['top', 'feed', 'sidebar', 'float', 'modal'].includes(String(body.position))) {
      updates.push(`position = '${String(body.position)}'`);
    }
    if (body?.weight !== undefined) updates.push(`weight = ${Validator.parsePositiveInt(body.weight, 1)}`);
    if (body?.max_show_per_day !== undefined) updates.push(`max_show_per_day = ${Validator.parsePositiveInt(body.max_show_per_day, 0)}`);
    if (body?.is_active !== undefined) updates.push(`is_active = ${body.is_active ? 'TRUE' : 'FALSE'}`);

    if (updates.length === 0) {
      return NextResponse.json({ error: '没有需要更新的字段' }, { status: 400 });
    }

    await ensureAdsTables();
    const db = await getDb();
    await db.execute(`UPDATE ads SET ${updates.join(', ')} WHERE id = ${adId}`);

    return NextResponse.json({ success: true, message: '更新成功' });
  } catch (error) {
    console.error('更新广告失败:', error);
    return NextResponse.json({ error: '更新广告失败' }, { status: 500 });
  }
}

// DELETE: 删除广告
export async function DELETE(request: NextRequest) {
  try {
    const auth = await checkAdmin(request);
    if (auth instanceof NextResponse) return auth;

    const { searchParams } = new URL(request.url);
    const adId = Validator.parsePositiveInt(searchParams.get('id'), 0);
    if (!adId) {
      return NextResponse.json({ error: '缺少广告ID' }, { status: 400 });
    }

    await ensureAdsTables();
    const db = await getDb();
    await db.execute(`DELETE FROM ads WHERE id = ${adId}`);
    await db.execute(`DELETE FROM ad_stats WHERE ad_id = ${adId}`);

    return NextResponse.json({ success: true, message: '删除成功' });
  } catch (error) {
    console.error('删除广告失败:', error);
    return NextResponse.json({ error: '删除广告失败' }, { status: 500 });
  }
}
