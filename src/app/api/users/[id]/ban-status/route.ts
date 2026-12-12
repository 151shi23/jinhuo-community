export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureAllTables } from '../../../lib/ensure-tables';

// 检查用户的评论禁言状态
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await ensureAllTables();

    const authHeader = request.headers.get('authorization');
    if (!authHeader) {
      return NextResponse.json({ error: '未授权' }, { status: 401 });
    }

    const requestUserId = parseInt(authHeader.replace('Bearer ', ''));
    const resolvedParams = await params;
    const userId = parseInt(resolvedParams.id);

    if (isNaN(userId)) {
      return NextResponse.json({ error: '无效的用户ID' }, { status: 400 });
    }

    const db = await getDb();

    const result = await db.execute(`
      SELECT comment_banned_until FROM users WHERE id = ${userId}
    `);

    if (!result || result.rows.length === 0) {
      return NextResponse.json({ isBanned: false, remainingMinutes: 0 });
    }

    const bannedUntil = (result.rows[0] as any).comment_banned_until;

    if (!bannedUntil) {
      return NextResponse.json({ isBanned: false, remainingMinutes: 0 });
    }

    const bannedUntilDate = new Date(bannedUntil);
    const now = new Date();

    if (now > bannedUntilDate) {
      // 禁言已过期，清除禁言状态
      await db.execute(`
        UPDATE users SET comment_banned_until = NULL WHERE id = ${userId}
      `);
      return NextResponse.json({ isBanned: false, remainingMinutes: 0 });
    }

    // 计算剩余禁言时间（分钟）
    const remainingMs = bannedUntilDate.getTime() - now.getTime();
    const remainingMinutes = Math.ceil(remainingMs / (1000 * 60));

    return NextResponse.json({
      isBanned: true,
      remainingMinutes,
      bannedUntil: bannedUntil
    });
  } catch (error) {
    console.error('检查禁言状态失败:', error);
    return NextResponse.json(
      { error: '检查禁言状态失败', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}
