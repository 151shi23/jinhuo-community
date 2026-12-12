import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureAllTables } from '@/app/api/lib/ensure-tables';

// 管理员邮箱列表
const ADMIN_EMAILS = [
  'admin1@example.com',
  'admin2@example.com',
  'superadmin@example.com',
  'admin3@example.com',
];

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await ensureAllTables();

    const { id: postId } = await params;
    const body = await request.json();
    const { action, adminId } = body;

    if (!action || !adminId) {
      return NextResponse.json(
        { error: '缺少必填参数' },
        { status: 400 }
      );
    }

    const db = await getDb();

    // 验证管理员身份
    const adminResult = await db.execute(
      `SELECT email FROM users WHERE id = ${adminId}`
    );

    if (!adminResult || adminResult.rows.length === 0) {
      return NextResponse.json(
        { error: '管理员不存在' },
        { status: 404 }
      );
    }

    const adminEmail = adminResult.rows[0].email as string;
    if (!ADMIN_EMAILS.includes(adminEmail)) {
      return NextResponse.json(
        { error: '无权操作' },
        { status: 403 }
      );
    }

    // 检查帖子是否存在
    const postResult = await db.execute(
      `SELECT id, is_featured FROM posts WHERE id = ${parseInt(postId)}`
    );

    if (!postResult || postResult.rows.length === 0) {
      return NextResponse.json(
        { error: '帖子不存在' },
        { status: 404 }
      );
    }

    // 检查is_featured字段是否存在
    const checkColumn = await db.execute(`
      SELECT column_name FROM information_schema.columns
      WHERE table_name = 'posts' AND column_name = 'is_featured'
    `);

    if (checkColumn.rows.length === 0) {
      await db.execute(`ALTER TABLE posts ADD COLUMN is_featured BOOLEAN DEFAULT FALSE`);
    }

    const post = postResult.rows[0];
    let newFeaturedStatus = false;

    if (action === 'feature') {
      // 设为精选
      newFeaturedStatus = true;
    } else if (action === 'unfeature') {
      // 取消精选
      newFeaturedStatus = false;
    } else {
      return NextResponse.json(
        { error: '无效的操作' },
        { status: 400 }
      );
    }

    // 更新帖子精选状态
    await db.execute(
      `UPDATE posts SET is_featured = ${newFeaturedStatus} WHERE id = ${parseInt(postId)}`
    );

    return NextResponse.json({
      success: true,
      isFeatured: newFeaturedStatus,
      message: newFeaturedStatus ? '已设为精选' : '已取消精选',
    });
  } catch (error) {
    console.error('设置帖子精选失败:', error);
    return NextResponse.json(
      { error: '设置帖子精选失败' },
      { status: 500 }
    );
  }
}
