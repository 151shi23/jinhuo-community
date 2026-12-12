import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { requireAdmin } from '@/lib/security';

/**
 * PUT /api/admin/themes/[id]
 * 更新主题配置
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

  try {
    const { id } = await params;
    const themeId = parseInt(id);
    if (isNaN(themeId)) {
      return NextResponse.json({ error: '无效的主题ID' }, { status: 400 });
    }

    const body = await request.json();
    const {
      name,
      description,
      type,
      subType,
      rarity,
      category,
      tags,
      price,
      params: themeParams,
      effects,
      animations,
      customImages,
      target,
      previewUrls,
    } = body;

    const metadata = {
      params: themeParams || {},
      effects: effects || [],
      animations: animations || [],
      customImages: customImages || {},
    };

    const setClauses: string[] = [];
    if (name !== undefined) setClauses.push(`name = '${name.replace(/'/g, "''")}'`);
    if (description !== undefined) setClauses.push(`description = '${description.replace(/'/g, "''")}'`);
    if (type !== undefined) setClauses.push(`type = '${type}'`);
    if (subType !== undefined) setClauses.push(`sub_type = '${subType}'`);
    if (rarity !== undefined) setClauses.push(`rarity = '${rarity}'`);
    if (category !== undefined) setClauses.push(`category = '${category}'`);
    if (tags !== undefined) setClauses.push(`tags = ARRAY['${tags.join("','")}']`);
    if (price !== undefined) setClauses.push(`price = ${price}`);
    if (target !== undefined) setClauses.push(`target = '${target}'`);
    if (previewUrls !== undefined) setClauses.push(`preview_urls = ARRAY['${previewUrls.join("','")}']`);
    setClauses.push(`metadata = '${JSON.stringify(metadata).replace(/'/g, "''")}'::jsonb`);
    setClauses.push(`updated_at = NOW()`);

    if (setClauses.length === 0) {
      return NextResponse.json({ error: '没有需要更新的字段' }, { status: 400 });
    }

    await db.execute(`
      UPDATE themes SET ${setClauses.join(', ')} WHERE id = ${themeId}
    `);

    return NextResponse.json({
      success: true,
      message: '主题更新成功',
    });
  } catch (error) {
    console.error('更新主题失败:', error);
    return NextResponse.json({ error: '更新主题失败' }, { status: 500 });
  }
}

/**
 * DELETE /api/admin/themes/[id]
 * 删除主题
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

  try {
    const { id } = await params;
    const themeId = parseInt(id);
    if (isNaN(themeId)) {
      return NextResponse.json({ error: '无效的主题ID' }, { status: 400 });
    }

    await db.execute(`DELETE FROM theme_equipments WHERE theme_id = ${themeId}`);
    await db.execute(`DELETE FROM theme_ownership WHERE theme_id = ${themeId}`);
    await db.execute(`DELETE FROM themes WHERE id = ${themeId}`);

    return NextResponse.json({
      success: true,
      message: '主题删除成功',
    });
  } catch (error) {
    console.error('删除主题失败:', error);
    return NextResponse.json({ error: '删除主题失败' }, { status: 500 });
  }
}
