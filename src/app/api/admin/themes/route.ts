export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { requireAdmin } from '@/lib/security';

/**
 * GET /api/admin/themes
 * 获取管理员主题列表
 */
export async function GET(request: NextRequest) {
  const db = await getDb();
  const adminCheck = await requireAdmin(db, request.headers.get('authorization'));
  if (adminCheck.error || !adminCheck.user) {
    return NextResponse.json({ error: adminCheck.error || '未授权' }, { status: 401 });
  }

  try {
    const result = await db.execute(`
      SELECT * FROM themes ORDER BY created_at DESC
    `);

    return NextResponse.json({
      success: true,
      themes: result.rows || [],
    });
  } catch (error) {
    console.error('获取主题列表失败:', error);
    return NextResponse.json({ error: '获取主题列表失败' }, { status: 500 });
  }
}

/**
 * POST /api/admin/themes
 * 创建新主题（管理员通过可视化编辑器生成）
 */
export async function POST(request: NextRequest) {
  const db = await getDb();
  const adminCheck = await requireAdmin(db, request.headers.get('authorization'));
  if (adminCheck.error || !adminCheck.user) {
    return NextResponse.json({ error: adminCheck.error || '未授权' }, { status: 401 });
  }

  try {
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

    if (!name || !type || !rarity || !category) {
      return NextResponse.json({ error: '缺少必填字段' }, { status: 400 });
    }

    const validRarities = ['common', 'rare', 'epic', 'legendary'];
    if (!validRarities.includes(rarity)) {
      return NextResponse.json({ error: '无效的稀有度' }, { status: 400 });
    }

    const validCategories = ['official', 'festival', 'seasonal', 'special', 'premium'];
    if (!validCategories.includes(category)) {
      return NextResponse.json({ error: '无效的分类' }, { status: 400 });
    }

    const metadata = {
      params: themeParams || {},
      effects: effects || [],
      animations: animations || [],
      customImages: customImages || {},
    };

    const result = await db.execute(`
      INSERT INTO themes (
        name, description, type, sub_type, rarity, category, tags,
        price, price_tier, creator_id, creator_name, creator_level,
        is_official, review_status, metadata, preview_urls, target,
        version, min_app_version, max_app_version
      ) VALUES (
        '${name.replace(/'/g, "''")}',
        '${(description || '').replace(/'/g, "''")}',
        '${type}',
        ${subType ? `'${subType}'` : 'NULL'},
        '${rarity}',
        '${category}',
        ${tags && tags.length > 0 ? `ARRAY['${tags.join("','")}']` : 'NULL'},
        ${price || 0},
        '${rarity === 'legendary' ? 'premium' : rarity === 'epic' ? 'mid' : 'free'}',
        ${adminCheck.user.id},
        '${(adminCheck.user.username || 'Admin').replace(/'/g, "''")}',
        'admin',
        TRUE,
        'approved',
        '${JSON.stringify(metadata).replace(/'/g, "''")}'::jsonb,
        ${previewUrls && previewUrls.length > 0 ? `ARRAY['${previewUrls.join("','")}']` : 'NULL'},
        ${target ? `'${target}'` : 'NULL'},
        '1.0.0',
        NULL,
        NULL
      )
      RETURNING id
    `);

    const themeId = result.rows?.[0]?.id;

    return NextResponse.json({
      success: true,
      themeId,
      message: '主题创建成功',
    });
  } catch (error) {
    console.error('创建主题失败:', error);
    return NextResponse.json({ error: '创建主题失败' }, { status: 500 });
  }
}
