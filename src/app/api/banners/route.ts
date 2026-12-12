export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureAllTables } from '@/app/api/lib/ensure-tables';

/**
 * 公开的横幅 API
 * 获取所有启用的横幅，无需管理员权限
 */
export async function GET() {
  try {
    await ensureAllTables();

    const db = await getDb();

    // 检查横幅表是否存在
    const checkTableResult = await db.execute(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables
        WHERE table_schema = 'public'
        AND table_name = 'banners'
      );
    `);

    const tableExists = checkTableResult?.rows?.[0]?.exists;

    if (!tableExists) {
      return NextResponse.json({
        success: true,
        banners: [],
      });
    }

    // 获取所有启用的横幅，按显示顺序排序
    const result = await db.execute(
      `SELECT * FROM banners WHERE is_active = true ORDER BY display_order ASC, created_at DESC`
    );

    const banners = (result?.rows || []).map((banner: any) => ({
      id: banner.id,
      title: banner.title,
      description: banner.description || '',
      imageUrl: banner.image_url,
      link: banner.link || '',
      isActive: banner.is_active,
      displayOrder: banner.display_order,
      createdAt: banner.created_at,
    }));

    return NextResponse.json({
      success: true,
      banners,
    });
  } catch (error) {
    console.error('获取横幅列表失败:', error);
    return NextResponse.json(
      { error: '获取横幅列表失败' },
      { status: 500 }
    );
  }
}
