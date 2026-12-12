import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureNovelTables } from '@/lib/db-novel';

/**
 * POST /api/novels/[id]/tip
 * 打赏小说作者（🔥币转账，无抽成）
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
    const { userId, amount, message, chapterId } = body;

    if (!userId || !amount || amount <= 0) {
      return NextResponse.json({ success: false, error: '缺少必填字段或金额无效' }, { status: 400 });
    }

    if (message && message.length > 200) {
      return NextResponse.json({ success: false, error: '留言不能超过200字' }, { status: 400 });
    }

    // 获取用户余额
    const userResult = await db.execute(`
      SELECT fire_coins FROM users WHERE id = ${parseInt(userId)}
    `);

    if (!userResult.rows || userResult.rows.length === 0) {
      return NextResponse.json({ success: false, error: '用户不存在' }, { status: 404 });
    }

    const user = userResult.rows[0] as any;
    if (user.fire_coins < amount) {
      return NextResponse.json({ success: false, error: '余额不足' }, { status: 400 });
    }

    // 获取小说信息
    const novelResult = await db.execute(`
      SELECT author_id, title FROM novels WHERE id = ${novelIdInt}
    `);

    if (!novelResult.rows || novelResult.rows.length === 0) {
      return NextResponse.json({ success: false, error: '小说不存在' }, { status: 404 });
    }

    const novel = novelResult.rows[0] as any;
    const authorId = novel.author_id;

    // 不能打赏自己
    if (authorId === parseInt(userId)) {
      return NextResponse.json({ success: false, error: '不能打赏自己' }, { status: 400 });
    }

    // 扣款
    await db.execute(`
      UPDATE users SET fire_coins = fire_coins - ${amount} WHERE id = ${parseInt(userId)}
    `);

    // 加钱给作者（无抽成）
    await db.execute(`
      UPDATE users SET fire_coins = fire_coins + ${amount} WHERE id = ${authorId}
    `);

    // 记录打赏
    const result = await db.execute(`
      INSERT INTO novel_rewards (user_id, author_id, novel_id, chapter_id, amount, message)
      VALUES (
        ${parseInt(userId)},
        ${authorId},
        ${novelIdInt},
        ${chapterId || 'NULL'},
        ${amount},
        ${message ? `'${message.replace(/'/g, "''")}'` : 'NULL'}
      ) RETURNING id, created_at
    `);

    const reward = result.rows[0];

    // 更新小说点赞数
    await db.execute(`
      UPDATE novels SET like_count = like_count + 1 WHERE id = ${novelIdInt}
    `);

    return NextResponse.json({
      success: true,
      reward: {
        id: reward.id,
        amount,
        message,
        created_at: reward.created_at
      },
      remainingCoins: user.fire_coins - amount
    });
  } catch (error) {
    console.error('打赏失败:', error);
    return NextResponse.json({ success: false, error: '服务器错误' }, { status: 500 });
  }
}
