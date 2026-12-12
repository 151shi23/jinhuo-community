export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureNovelTables } from '@/lib/db-novel';

/**
 * GET /api/novels/[id]/chapters/[chapterId]
 * 获取章节详情
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; chapterId: string }> }
) {
  try {
    await ensureNovelTables();
    const db = await getDb();

    const { id, chapterId } = await params;
    const novelIdInt = parseInt(id);
    const chapterIdInt = parseInt(chapterId);
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get('userId');

    // 获取章节详情
    const chapterResult = await db.execute(`
      SELECT 
        c.*,
        n.author_id,
        n.is_paid as novel_is_paid
      FROM novel_chapters c
      JOIN novels n ON c.novel_id = n.id
      WHERE c.id = ${chapterIdInt} AND c.novel_id = ${novelIdInt}
    `);

    if (chapterResult.rows.length === 0) {
      return NextResponse.json({ success: false, error: '章节不存在' }, { status: 404 });
    }

    const chapter = chapterResult.rows[0] as any;

    // 检查权限
    let isReadable = chapter.is_free;
    let isAuthor = false;
    let isPurchased = false;

    if (userId) {
      const userIdInt = parseInt(userId);
      isAuthor = chapter.author_id === userIdInt;

      if (!isAuthor) {
        // 检查是否已购买
        const purchaseResult = await db.execute(`
          SELECT id FROM novel_chapter_purchases
          WHERE user_id = ${userIdInt} AND chapter_id = ${chapterIdInt}
        `);
        if (purchaseResult.rows.length > 0) {
          isReadable = true;
          isPurchased = true;
        }
      } else {
        isReadable = true;
      }
    }

    // 如果不可读，只返回摘要
    if (!isReadable) {
      const preview = chapter.content.substring(0, 500);
      return NextResponse.json({
        success: true,
        chapter: {
          ...chapter,
          is_paid: !chapter.is_free,  // 将 is_free 转换为 is_paid
          content: preview + '...',
          is_readable: false,
          is_purchased: isPurchased
        }
      });
    }

    // 更新阅读记录
    if (userId && isReadable) {
      await db.execute(`
        INSERT INTO novel_bookshelf (user_id, novel_id, last_read_chapter_id, last_read_time)
        VALUES (${parseInt(userId)}, ${novelIdInt}, ${chapterIdInt}, CURRENT_TIMESTAMP)
        ON CONFLICT (user_id, novel_id)
        DO UPDATE SET
          last_read_chapter_id = ${chapterId},
          last_read_time = CURRENT_TIMESTAMP
      `);
    }

    return NextResponse.json({
      success: true,
      chapter: {
        ...chapter,
        is_paid: !chapter.is_free,  // 将 is_free 转换为 is_paid
        is_purchased: isPurchased,
        is_readable: true
      }
    });
  } catch (error) {
    console.error('获取章节详情失败:', error);
    return NextResponse.json({ success: false, error: '服务器错误' }, { status: 500 });
  }
}

/**
 * PUT /api/novels/[novelId]/chapters/[chapterId]
 * 更新章节
 */
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; chapterId: string }> }
) {
  try {
    await ensureNovelTables();
    const db = await getDb();

    const { id, chapterId } = await params;
    const novelIdInt = parseInt(id);
    const chapterIdInt = parseInt(chapterId);
    const body = await request.json();
    const { userId, title, content, isFree, price, isPublished } = body;

    // 检查权限
    const novelResult = await db.execute(`
      SELECT n.author_id, n.status
      FROM novels n
      WHERE n.id = ${novelIdInt}
    `);

    if (novelResult.rows.length === 0) {
      return NextResponse.json({ success: false, error: '小说不存在' }, { status: 404 });
    }

    const novel = novelResult.rows[0] as any;
    if (novel.author_id !== parseInt(userId)) {
      return NextResponse.json({ success: false, error: '无权修改章节' }, { status: 403 });
    }

    // 获取原章节字数
    const oldChapterResult = await db.execute(`
      SELECT word_count FROM novel_chapters
      WHERE id = ${chapterIdInt} AND novel_id = ${novelIdInt}
    `);

    if (oldChapterResult.rows.length === 0) {
      return NextResponse.json({ success: false, error: '章节不存在' }, { status: 404 });
    }

    const oldWordCount = (oldChapterResult.rows[0] as any)?.word_count || 0;
    const newWordCount = content?.length || oldWordCount;
    const wordCountDiff = newWordCount - oldWordCount;

    // 更新章节
    await db.execute(`
      UPDATE novel_chapters SET
        title = '${title.replace(/'/g, "''")}',
        content = '${content.replace(/'/g, "''")}',
        word_count = ${newWordCount},
        is_free = ${isFree ? 'true' : 'false'},
        price = ${price || 0},
        is_published = ${isPublished ? 'true' : 'false'},
        updated_at = CURRENT_TIMESTAMP
      WHERE id = ${chapterIdInt} AND novel_id = ${novelIdInt}
    `);

    // 更新小说字数
    await db.execute(`
      UPDATE novels SET
        word_count = word_count + ${wordCountDiff},
        updated_at = CURRENT_TIMESTAMP
      WHERE id = ${novelIdInt}
    `);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('更新章节失败:', error);
    return NextResponse.json({ success: false, error: '服务器错误' }, { status: 500 });
  }
}

/**
 * DELETE /api/novels/[id]/chapters/[chapterId]
 * 删除章节
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; chapterId: string }> }
) {
  try {
    await ensureNovelTables();
    const db = await getDb();

    const { id, chapterId } = await params;
    const novelIdInt = parseInt(id);
    const chapterIdInt = parseInt(chapterId);
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get('userId');

    if (!userId) {
      return NextResponse.json({ success: false, error: '缺少用户ID' }, { status: 400 });
    }

    // 检查权限
    const novelResult = await db.execute(`
      SELECT author_id FROM novels WHERE id = ${novelIdInt}
    `);

    if (novelResult.rows.length === 0) {
      return NextResponse.json({ success: false, error: '小说不存在' }, { status: 404 });
    }

    const novel = novelResult.rows[0] as any;
    if (novel.author_id !== parseInt(userId)) {
      return NextResponse.json({ success: false, error: '无权删除章节' }, { status: 403 });
    }

    // 获取章节字数
    const chapterResult = await db.execute(`
      SELECT word_count FROM novel_chapters
      WHERE id = ${chapterIdInt} AND novel_id = ${novelIdInt}
    `);

    if (chapterResult.rows.length === 0) {
      return NextResponse.json({ success: false, error: '章节不存在' }, { status: 404 });
    }

    const wordCount = (chapterResult.rows[0] as any)?.word_count || 0;

    // 删除章节
    await db.execute(`DELETE FROM novel_chapters WHERE id = ${chapterIdInt} AND novel_id = ${novelIdInt}`);

    // 更新小说字数
    await db.execute(`
      UPDATE novels SET
        word_count = word_count - ${wordCount},
        updated_at = CURRENT_TIMESTAMP
      WHERE id = ${novelIdInt}
    `);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('删除章节失败:', error);
    return NextResponse.json({ success: false, error: '服务器错误' }, { status: 500 });
  }
}
