export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureNovelTables } from '@/lib/db-novel';

/**
 * GET /api/novels/[novelId]/chapters
 * 获取章节列表
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await ensureNovelTables();
    const db = await getDb();

    const { id } = await params;
    const novelIdInt = parseInt(id);
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get('userId');
    const publishedOnly = searchParams.get('publishedOnly') !== 'false';

    const condition = publishedOnly ? 'AND is_published = true' : '';

    let query = `
      SELECT
        id, chapter_number, title, word_count, is_free, price, is_published, created_at, updated_at, content
      FROM novel_chapters
      WHERE novel_id = ${novelIdInt} ${condition}
      ORDER BY chapter_number ASC
    `;

    const result = await db.execute(query);

    let chapters = result.rows;

    // 如果提供了userId，检查哪些章节已购买
    if (userId) {
      const purchasedResult = await db.execute(`
        SELECT chapter_id
        FROM novel_chapter_purchases
        WHERE user_id = ${parseInt(userId)} AND novel_id = ${novelIdInt}
      `);
      const purchasedChapterIds = purchasedResult.rows.map((row: any) => row.chapter_id);

      // 检查是否是作者
      const novelResult = await db.execute(`
        SELECT author_id FROM novels WHERE id = ${novelIdInt}
      `);
      const novel = novelResult.rows[0] as any;
      const isAuthor = novel?.author_id === parseInt(userId);

      // 添加已购买和可读状态，并统一字段名
      chapters = chapters.map((chapter: any) => ({
        ...chapter,
        is_paid: !chapter.is_free,  // 将 is_free 转换为 is_paid
        is_purchased: isAuthor || purchasedChapterIds.includes(chapter.id),
        is_readable: isAuthor || chapter.is_free || purchasedChapterIds.includes(chapter.id)
      }));
    } else {
      // 如果没有userId，也要转换字段名
      chapters = chapters.map((chapter: any) => ({
        ...chapter,
        is_paid: !chapter.is_free,  // 将 is_free 转换为 is_paid
        is_purchased: false,
        is_readable: chapter.is_free
      }));
    }

    return NextResponse.json({
      success: true,
      chapters
    });
  } catch (error) {
    console.error('获取章节列表失败:', error);
    return NextResponse.json({ success: false, error: '服务器错误' }, { status: 500 });
  }
}

/**
 * POST /api/novels/[novelId]/chapters
 * 创建章节
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await ensureNovelTables();
    const db = await getDb();

    const { id } = await params;
    const novelIdInt = parseInt(id);
    const body = await request.json();
    const { userId, title, content, isFree, price, isPublished } = body;

    if (!userId || !title || !content) {
      return NextResponse.json({ success: false, error: '缺少必填字段' }, { status: 400 });
    }

    // 检查权限
    const novelResult = await db.execute(`
      SELECT author_id, status FROM novels WHERE id = ${novelIdInt}
    `);

    if (novelResult.rows.length === 0) {
      return NextResponse.json({ success: false, error: '小说不存在' }, { status: 404 });
    }

    const novel = novelResult.rows[0] as any;
    if (novel.author_id !== parseInt(userId)) {
      return NextResponse.json({ success: false, error: '无权添加章节' }, { status: 403 });
    }

    // 如果小说未通过审核，不允许添加已发布章节
    if (isPublished && novel.status !== 'published') {
      return NextResponse.json({ success: false, error: '小说未通过审核' }, { status: 400 });
    }

    // 获取最新章节号
    const lastChapterResult = await db.execute(`
      SELECT chapter_number FROM novel_chapters
      WHERE novel_id = ${novelIdInt}
      ORDER BY chapter_number DESC
      LIMIT 1
    `);
    const lastChapterNumber = (lastChapterResult.rows[0] as any)?.chapter_number || 0;
    const newChapterNumber = lastChapterNumber + 1;

    // 计算字数
    const wordCount = content.length;

    // 插入章节
    const result = await db.execute(`
      INSERT INTO novel_chapters (
        novel_id, chapter_number, title, content, word_count, is_free, price, is_published
      ) VALUES (
        ${novelIdInt},
        ${newChapterNumber},
        '${title.replace(/'/g, "''")}',
        '${content.replace(/'/g, "''")}',
        ${wordCount},
        ${isFree ? 'true' : 'false'},
        ${price || 0},
        ${isPublished ? 'true' : 'false'}
      ) RETURNING id, chapter_number
    `);

    // 更新小说字数
    await db.execute(`
      UPDATE novels SET
        word_count = word_count + ${wordCount},
        updated_at = CURRENT_TIMESTAMP
      WHERE id = ${novelIdInt}
    `);

    const chapter = result.rows[0];

    return NextResponse.json({
      success: true,
      chapter
    });
  } catch (error) {
    console.error('创建章节失败:', error);
    return NextResponse.json({ success: false, error: '服务器错误' }, { status: 500 });
  }
}

/**
 * PUT /api/novels/[novelId]/chapters
 * 批量更新章节排序（暂未实现）
 */
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  return NextResponse.json({ success: false, error: '功能开发中' }, { status: 501 });
}
