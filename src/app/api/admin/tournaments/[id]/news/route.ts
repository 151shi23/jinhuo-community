export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { ensureAllTables } from '@/app/api/lib/ensure-tables';
import { requireAdmin } from '@/lib/security';
import { Validator } from '@/lib/security';

/**
 * GET - 获取赛事新闻/预告列表
 * POST - 创建赛事新闻/预告
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await ensureAllTables();
    const db = await getDb();

    const auth = await requireAdmin(db, request.headers.get('authorization'));
    if (auth.error || !auth.user) {
      return NextResponse.json({ error: auth.error || '未授权' }, { status: 401 });
    }

    const { id } = await params;
    if (!Validator.isPositiveInteger(id)) {
      return NextResponse.json({ error: '无效的赛事ID' }, { status: 400 });
    }
    const safeId = Validator.parsePositiveInt(id);

    const result = await db.execute(`
      SELECT tn.*, u.nickname as author_name
      FROM tournament_news tn
      LEFT JOIN users u ON tn.created_by = u.id
      WHERE tn.tournament_id = ${safeId}
      ORDER BY tn.is_pinned DESC, tn.created_at DESC
    `);

    return NextResponse.json({ success: true, news: result.rows });
  } catch (error) {
    console.error('获取赛事新闻失败:', error);
    return NextResponse.json({ error: '获取赛事新闻失败' }, { status: 500 });
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await ensureAllTables();
    const db = await getDb();

    const auth = await requireAdmin(db, request.headers.get('authorization'));
    if (auth.error || !auth.user) {
      return NextResponse.json({ error: auth.error || '未授权' }, { status: 401 });
    }

    const { id } = await params;
    if (!Validator.isPositiveInteger(id)) {
      return NextResponse.json({ error: '无效的赛事ID' }, { status: 400 });
    }
    const safeId = Validator.parsePositiveInt(id);

    const body = await request.json();

    const { title, content, type, is_pinned, news_id } = body;

    // 更新已有新闻
    if (news_id && Validator.isPositiveInteger(news_id)) {
      const safeNewsId = Validator.parsePositiveInt(news_id);
      const updates: string[] = [];
      if (title) updates.push(`title = '${Validator.sanitizeString(title)}'`);
      if (content !== undefined) updates.push(`content = '${Validator.sanitizeString(content)}'`);
      if (type) updates.push(`type = '${Validator.sanitizeString(type)}'`);
      if (is_pinned !== undefined) updates.push(`is_pinned = ${is_pinned ? 'TRUE' : 'FALSE'}`);
      updates.push(`updated_at = NOW()`);

      await db.execute(
        `UPDATE tournament_news SET ${updates.join(', ')} WHERE id = ${safeNewsId} AND tournament_id = ${safeId}`
      );
      return NextResponse.json({ success: true });
    }

    // 创建新新闻
    if (!title || !Validator.sanitizeString(title)) {
      return NextResponse.json({ error: '标题不能为空' }, { status: 400 });
    }

    const safeTitle = Validator.sanitizeString(title);
    const safeContent = content ? Validator.sanitizeString(content) : '';
    const safeType = type || 'announcement';

    await db.execute(`
      INSERT INTO tournament_news (tournament_id, title, content, type, is_pinned, created_by)
      VALUES (${safeId}, '${safeTitle}', '${safeContent}', '${safeType}',
        ${is_pinned ? 'TRUE' : 'FALSE'}, ${auth.user.id})
    `);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('创建赛事新闻失败:', error);
    return NextResponse.json({ error: '创建赛事新闻失败' }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await ensureAllTables();
    const db = await getDb();

    const auth = await requireAdmin(db, request.headers.get('authorization'));
    if (auth.error || !auth.user) {
      return NextResponse.json({ error: auth.error || '未授权' }, { status: 401 });
    }

    const { id } = await params;
    if (!Validator.isPositiveInteger(id)) {
      return NextResponse.json({ error: '无效的赛事ID' }, { status: 400 });
    }
    const safeId = Validator.parsePositiveInt(id);

    const body = await request.json();

    if (body.news_id && Validator.isPositiveInteger(body.news_id)) {
      const safeNewsId = Validator.parsePositiveInt(body.news_id);
      await db.execute(
        `DELETE FROM tournament_news WHERE id = ${safeNewsId} AND tournament_id = ${safeId}`
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('删除赛事新闻失败:', error);
    return NextResponse.json({ error: '删除赛事新闻失败' }, { status: 500 });
  }
}
