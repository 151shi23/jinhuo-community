import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureAllTables } from '@/app/api/lib/ensure-tables';

/**
 * 更新用户个性签名
 */
export async function PUT(request: NextRequest) {
  try {
    await ensureAllTables();

    const authHeader = request.headers.get('Authorization');
    if (!authHeader) {
      return NextResponse.json({ error: '未授权' }, { status: 401 });
    }

    const userId = parseInt(authHeader.replace('Bearer ', ''));
    if (isNaN(userId)) {
      return NextResponse.json({ error: '无效的用户ID' }, { status: 401 });
    }

    const body = await request.json();
    const { bio } = body;

    // 验证签名长度
    if (bio && bio.length > 200) {
      return NextResponse.json({ error: '个性签名不能超过200个字符' }, { status: 400 });
    }

    const db = await getDb();

    // 更新用户个性签名
    await db.execute(
      `UPDATE users SET bio = '${bio || ''}', updated_at = NOW() WHERE id = ${userId}`
    );

    return NextResponse.json({
      success: true,
      message: '个性签名修改成功',
      bio: bio || null,
    });
  } catch (error) {
    console.error('更新个性签名失败:', error);
    return NextResponse.json(
      { error: '更新个性签名失败' },
      { status: 500 }
    );
  }
}
