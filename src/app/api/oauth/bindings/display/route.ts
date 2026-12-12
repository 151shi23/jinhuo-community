export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { ensureOAuthTables, validateDisplayData, verifySecret } from '@/lib/oauth/utils';
import { Validator } from '@/lib/security';

/**
 * GET /api/oauth/bindings/display
 * 第三方应用查看当前绑定的展示数据
 *
 * PUT /api/oauth/bindings/display
 * 第三方应用更新绑定的展示数据
 *
 * 需要 Bearer Token 认证
 */
export async function GET(request: NextRequest) {
  const db = await getDb();
  await ensureOAuthTables(db);

  try {
    const authHeader = request.headers.get('authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return NextResponse.json({ error: '请提供 Access Token' }, { status: 401 });
    }
    const accessToken = authHeader.slice(7).trim();
    if (!accessToken) {
      return NextResponse.json({ error: '无效的 Access Token' }, { status: 401 });
    }
    const safeAccessToken = Validator.sqlString(accessToken);

    // 查找绑定
    const bindingResult = await db.execute(`
      SELECT ob.id, ob.user_id, ob.app_key, ob.permissions, ob.is_active
      FROM oauth_bindings ob
      WHERE ob.access_token = ${safeAccessToken} AND ob.is_active = true
    `);
    if (!bindingResult.rows?.length) {
      return NextResponse.json({ error: '无效或已失效的 Access Token' }, { status: 401 });
    }

    const binding = bindingResult.rows[0] as { id: number; user_id: number; app_key: string };

    // 获取展示数据
    const displayResult = await db.execute(`
      SELECT display_data, display_layout, is_active, created_at, updated_at
      FROM oauth_binding_display
      WHERE binding_id = ${binding.id}
    `);

    if (!displayResult.rows?.length) {
      return NextResponse.json({
        success: true,
        bindingId: binding.id,
        appKey: binding.app_key,
        displayData: null,
        displayLayout: 'compact',
      });
    }

    const display = displayResult.rows[0] as { display_data: string | Record<string, unknown>; display_layout: string; is_active: boolean; created_at: string; updated_at: string };

    return NextResponse.json({
      success: true,
      bindingId: binding.id,
      appKey: binding.app_key,
      displayData: typeof display.display_data === 'string' ? JSON.parse(display.display_data) : display.display_data,
      displayLayout: display.display_layout,
      isActive: display.is_active,
      updatedAt: display.updated_at,
    });
  } catch (error) {
    console.error('获取展示数据失败:', error);
    return NextResponse.json({ error: '获取展示数据失败' }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  const db = await getDb();
  await ensureOAuthTables(db);

  try {
    const authHeader = request.headers.get('authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return NextResponse.json({ error: '请提供 Access Token' }, { status: 401 });
    }
    const accessToken = authHeader.slice(7).trim();
    if (!accessToken) {
      return NextResponse.json({ error: '无效的 Access Token' }, { status: 401 });
    }
    const safeAccessToken = Validator.sqlString(accessToken);

    // 查找绑定
    const bindingResult = await db.execute(`
      SELECT ob.id, ob.user_id, ob.app_key, ob.is_active
      FROM oauth_bindings ob
      WHERE ob.access_token = ${safeAccessToken} AND ob.is_active = true
    `);
    if (!bindingResult.rows?.length) {
      return NextResponse.json({ error: '无效或已失效的 Access Token' }, { status: 401 });
    }

    const binding = bindingResult.rows[0] as { id: number; app_key: string };

    // 解析请求体
    const body = await request.json();
    const { display_data, display_layout } = body;

    if (display_data === undefined) {
      return NextResponse.json({ error: '缺少 display_data' }, { status: 400 });
    }

    // 校验 display_data
    const validation = validateDisplayData(display_data);
    if (!validation.valid) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }

    // 校验 layout
    const validLayouts = ['compact', 'full', 'list'];
    const layout = display_layout || 'compact';
    if (!validLayouts.includes(layout)) {
      return NextResponse.json({ error: `display_layout 只能是 ${validLayouts.join('/')}` }, { status: 400 });
    }

    const safeDisplayData = Validator.sqlString(JSON.stringify(display_data));
    const safeLayout = Validator.sqlString(layout);

    // UPSERT
    await db.execute(`
      INSERT INTO oauth_binding_display (binding_id, display_data, display_layout, updated_at)
      VALUES (${binding.id}, ${safeDisplayData}::jsonb, ${safeLayout}, NOW())
      ON CONFLICT (binding_id)
      DO UPDATE SET display_data = ${safeDisplayData}::jsonb, display_layout = ${safeLayout}, updated_at = NOW(), is_active = true
    `);

    return NextResponse.json({
      success: true,
      bindingId: binding.id,
      message: '展示数据已更新',
    });
  } catch (error) {
    console.error('更新展示数据失败:', error);
    return NextResponse.json({ error: '更新展示数据失败' }, { status: 500 });
  }
}
