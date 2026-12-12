export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureNovelTables } from '@/lib/db-novel';

/**
 * GET /api/novels/[id]
 * 获取小说详情
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await ensureNovelTables();
    const db = await getDb();

    const { id } = await params;
    const novelId = parseInt(id);

    // 获取小说详情
    const result = await db.execute(`
      SELECT 
        n.*,
        c.name as category_name, c.icon as category_icon,
        u.username as author_name
      FROM novels n
      LEFT JOIN novel_categories c ON n.category_id = c.id
      LEFT JOIN users u ON n.author_id = u.id
      WHERE n.id = ${novelId}
    `);

    if (result.rows.length === 0) {
      return NextResponse.json({ success: false, error: '小说不存在' }, { status: 404 });
    }

    const novel = result.rows[0];

    // 获取章节数量
    const chapterResult = await db.execute(`
      SELECT COUNT(*) as count FROM novel_chapters WHERE novel_id = ${novelId}
    `);
    const chapterCount = (chapterResult.rows[0] as any)?.count || 0;

    // 获取最新章节
    const latestChapterResult = await db.execute(`
      SELECT id, title, chapter_number, is_free, price
      FROM novel_chapters
      WHERE novel_id = ${novelId} AND is_published = true
      ORDER BY chapter_number DESC
      LIMIT 1
    `);
    const latestChapter = latestChapterResult.rows[0];

    return NextResponse.json({
      success: true,
      novel: {
        ...novel,
        total_words: novel.word_count,  // 将 word_count 转换为 total_words
        chapter_count: chapterCount,
        latest_chapter: latestChapter
      }
    });
  } catch (error) {
    console.error('获取小说详情失败:', error);
    return NextResponse.json({ success: false, error: '服务器错误' }, { status: 500 });
  }
}

/**
 * PUT /api/novels/[id]
 * 更新小说
 */
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await ensureNovelTables();
    const db = await getDb();

    const { id } = await params;
    const novelId = parseInt(id);
    const body = await request.json();
    const { userId, title, cover, description, categoryId, tags, novelStatus, isPaid } = body;

    // 检查权限（只有作者可以编辑）
    const checkResult = await db.execute(`
      SELECT author_id, status FROM novels WHERE id = ${novelId}
    `);

    if (checkResult.rows.length === 0) {
      return NextResponse.json({ success: false, error: '小说不存在' }, { status: 404 });
    }

    const novel = checkResult.rows[0] as any;
    if (novel.author_id !== parseInt(userId)) {
      return NextResponse.json({ success: false, error: '无权修改' }, { status: 403 });
    }

    // 如果已通过审核（published），不允许修改基本信息，只能修改novel_status
    if (novel.status === 'published') {
      // 已发布状态，只能修改novel_status（连载状态）
      await db.execute(`
        UPDATE novels SET
          novel_status = '${novelStatus || 'ongoing'}',
          updated_at = CURRENT_TIMESTAMP
        WHERE id = ${novelId}
      `);
    } else {
      // 未发布状态，可以修改所有信息，并重新提交审核
      await db.execute(`
        UPDATE novels SET
          title = '${title.replace(/'/g, "''")}',
          cover = ${cover ? `'${cover}'` : 'NULL'},
          description = '${description.replace(/'/g, "''")}',
          category_id = ${categoryId || 'NULL'},
          tags = ${tags && tags.length > 0 ? `'${JSON.stringify(tags)}'` : "'{}'"},
          novel_status = '${novelStatus || 'ongoing'}',
          is_paid = ${isPaid ? 'true' : 'false'},
          status = 'pending',
          audit_remark = NULL,
          updated_at = CURRENT_TIMESTAMP
        WHERE id = ${novelId}
      `);
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('更新小说失败:', error);
    return NextResponse.json({ success: false, error: '服务器错误' }, { status: 500 });
  }
}

/**
 * DELETE /api/novels/[id]
 * 删除小说
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await ensureNovelTables();
    const db = await getDb();

    const { id } = await params;
    const novelId = parseInt(id);
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get('userId');

    if (!userId) {
      return NextResponse.json({ success: false, error: '缺少用户ID' }, { status: 400 });
    }

    // 检查权限（只有作者或管理员可以删除）
    const checkResult = await db.execute(`
      SELECT author_id FROM novels WHERE id = ${novelId}
    `);

    if (checkResult.rows.length === 0) {
      return NextResponse.json({ success: false, error: '小说不存在' }, { status: 404 });
    }

    const novel = checkResult.rows[0] as any;
    if (novel.author_id !== parseInt(userId)) {
      return NextResponse.json({ success: false, error: '无权删除' }, { status: 403 });
    }

    // 删除小说（级联删除章节、书架等）
    await db.execute(`DELETE FROM novels WHERE id = ${novelId}`);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('删除小说失败:', error);
    return NextResponse.json({ success: false, error: '服务器错误' }, { status: 500 });
  }
}
