import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { requireAdmin } from '@/lib/security';
import { ensureOAuthTables } from '@/lib/oauth/utils';

/**
 * PUT /api/admin/oauth-apps/[id]
 * 更新第三方应用
 */
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const db = await getDb();
  const adminCheck = await requireAdmin(db, request.headers.get('authorization'));
  if (adminCheck.error || !adminCheck.user) {
    return NextResponse.json({ error: adminCheck.error || '未授权' }, { status: 401 });
  }

  await ensureOAuthTables(db);

  try {
    const { id } = await params;
    const safeId = parseInt(id);
    if (isNaN(safeId)) {
      return NextResponse.json({ error: '无效的应用ID' }, { status: 400 });
    }

    const body = await request.json();
    const updates: string[] = [];

    if (body.appName !== undefined) {
      updates.push(`app_name = '${String(body.appName).trim().replace(/'/g, "''")}'`);
    }
    if (body.appUrl !== undefined) {
      updates.push(`app_url = '${String(body.appUrl).trim().replace(/'/g, "''")}'`);
    }
    if (body.description !== undefined) {
      updates.push(`description = '${String(body.description).trim().replace(/'/g, "''")}'`);
    }
    if (body.permissions !== undefined) {
      updates.push(`permissions = '${JSON.stringify(body.permissions).replace(/'/g, "''")}'::jsonb`);
    }
    if (body.isActive !== undefined) {
      updates.push(`is_active = ${!!body.isActive}`);
    }
    if (body.iconUrl !== undefined) {
      const iconUrl = String(body.iconUrl).trim().replace(/'/g, "''");
      updates.push(`icon_url = '${iconUrl}'`);
    }
    if (body.redirectUri !== undefined) {
      updates.push(`redirect_uri = '${String(body.redirectUri).trim().replace(/'/g, "''")}'`);
    }
    if (body.displayConfig !== undefined) {
      updates.push(`display_config = '${JSON.stringify(body.displayConfig).replace(/'/g, "''")}'::jsonb`);
    }

    if (updates.length === 0) {
      return NextResponse.json({ error: '没有要更新的字段' }, { status: 400 });
    }

    updates.push(`updated_at = NOW()`);

    await db.execute(`UPDATE oauth_apps SET ${updates.join(', ')} WHERE id = ${safeId}`);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('更新应用失败:', error);
    return NextResponse.json({ error: '更新应用失败' }, { status: 500 });
  }
}

/**
 * DELETE /api/admin/oauth-apps/[id]
 * 删除第三方应用
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const db = await getDb();
  const adminCheck = await requireAdmin(db, request.headers.get('authorization'));
  if (adminCheck.error || !adminCheck.user) {
    return NextResponse.json({ error: adminCheck.error || '未授权' }, { status: 401 });
  }

  await ensureOAuthTables(db);

  try {
    const { id } = await params;
    const safeId = parseInt(id);
    if (isNaN(safeId)) {
      return NextResponse.json({ error: '无效的应用ID' }, { status: 400 });
    }

    // 获取 app_key 用于级联删除
    const appResult = await db.execute(`SELECT app_key FROM oauth_apps WHERE id = ${safeId}`);
    if (!appResult.rows?.length) {
      return NextResponse.json({ error: '应用不存在' }, { status: 404 });
    }
    const appKey = (appResult.rows[0] as any).app_key;

    // 级联删除绑定和待授权记录
    await db.execute(`DELETE FROM pending_authorizations WHERE app_key = '${appKey}'`);
    await db.execute(`DELETE FROM oauth_bindings WHERE app_key = '${appKey}'`);
    await db.execute(`DELETE FROM oauth_apps WHERE id = ${safeId}`);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('删除应用失败:', error);
    return NextResponse.json({ error: '删除应用失败' }, { status: 500 });
  }
}
