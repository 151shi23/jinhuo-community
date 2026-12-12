import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureNovelTables } from '@/lib/db-novel';

/**
 * POST /api/novels/[id]/chapters/[chapterId]/purchase
 * 购买章节
 */
export async function POST(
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
    const { userId } = body;

    if (!userId) {
      return NextResponse.json({ success: false, error: '缺少用户ID' }, { status: 400 });
    }

    const userIdInt = parseInt(userId);

    // 获取章节信息
    const chapterResult = await db.execute(`
      SELECT c.*, n.author_id, n.title as novel_title
      FROM novel_chapters c
      JOIN novels n ON c.novel_id = n.id
      WHERE c.id = ${chapterIdInt} AND c.novel_id = ${novelIdInt}
    `);

    if (chapterResult.rows.length === 0) {
      return NextResponse.json({ success: false, error: '章节不存在' }, { status: 404 });
    }

    const chapter = chapterResult.rows[0] as any;

    // 检查是否是作者（作者免费阅读）
    if (chapter.author_id === userIdInt) {
      return NextResponse.json({ success: true, message: '作者无需购买' });
    }

    // 检查是否是免费章节
    if (chapter.is_free) {
      return NextResponse.json({ success: true, message: '免费章节无需购买' });
    }

    // 检查是否已购买
    const purchaseResult = await db.execute(`
      SELECT id FROM novel_chapter_purchases
      WHERE user_id = ${userIdInt} AND chapter_id = ${chapterIdInt}
    `);

    if (purchaseResult.rows.length > 0) {
      return NextResponse.json({ success: true, message: '已购买' });
    }

    // 检查余额（从users表获取fire_coins）
    const userResult = await db.execute(`
      SELECT fire_coins FROM users WHERE id = ${userIdInt}
    `);

    if (userResult.rows.length === 0) {
      return NextResponse.json({ success: false, error: '用户不存在' }, { status: 404 });
    }

    const user = userResult.rows[0] as any;
    const balance = user.fire_coins || 0;

    if (balance < chapter.price) {
      return NextResponse.json({ success: false, error: '余额不足' }, { status: 400 });
    }

    // 执行事务：扣除用户余额、增加作者余额、记录购买
    await db.execute(`
      BEGIN
    `);

    try {
      // 扣除用户余额
      await db.execute(`
        UPDATE users SET fire_coins = fire_coins - ${chapter.price} WHERE id = ${userIdInt}
      `);

      // 增加作者余额（无抽成）
      await db.execute(`
        UPDATE users SET fire_coins = fire_coins + ${chapter.price} WHERE id = ${chapter.author_id}
      `);

      // 记录购买
      await db.execute(`
        INSERT INTO novel_chapter_purchases (user_id, novel_id, chapter_id, author_id, price)
        VALUES (${userIdInt}, ${novelIdInt}, ${chapterIdInt}, ${chapter.author_id}, ${chapter.price})
      `);

      await db.execute(`
        COMMIT
      `);

      return NextResponse.json({
        success: true,
        message: '购买成功'
      });
    } catch (error) {
      await db.execute(`ROLLBACK`);
      throw error;
    }
  } catch (error) {
    console.error('购买章节失败:', error);
    return NextResponse.json({ success: false, error: '服务器错误' }, { status: 500 });
  }
}
