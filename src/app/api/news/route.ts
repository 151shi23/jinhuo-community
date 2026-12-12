export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureAllTables } from '../lib/ensure-tables';
import { checkNewsEnabled } from '../lib/system-config';

// 获取所有新闻
export async function GET() {
  try {
    await ensureAllTables();

    // 检查新闻功能是否开启
    const newsCheck = await checkNewsEnabled();
    if (!newsCheck.enabled) {
      return NextResponse.json(
        { error: newsCheck.error || '新闻功能暂时不可用', news: [] },
        { status: 503 }
      );
    }

    const db = await getDb();
    const result = await db.execute(`
      SELECT * FROM news
      ORDER BY created_at DESC
    `);

    return NextResponse.json({
      news: result.rows,
    }, { status: 200 });
  } catch (error) {
    console.error('获取新闻失败:', error);
    return NextResponse.json(
      { error: '获取新闻失败', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}

// 创建新新闻
export async function POST(request: NextRequest) {
  try {
    await ensureAllTables();

    const body = await request.json();
    console.log('收到创建新闻请求:', body);

    const { title, content, content_type = 'markdown', image_keys = [] } = body;

    if (!title || !content) {
      return NextResponse.json({ error: '标题和内容不能为空' }, { status: 400 });
    }

    const db = await getDb();
    const now = new Date().toISOString();

    // 转义单引号
    const escapedTitle = title.replace(/'/g, "''");
    const escapedContent = content.replace(/'/g, "''");

    // 构建image_keys数组
    const imageKeysArray = image_keys.length > 0
      ? `ARRAY[${image_keys.map((key: string) => `'${key.replace(/'/g, "''")}'`).join(', ')}]::TEXT[]`
      : "'{}'::TEXT[]";

    const result = await db.execute(`
      INSERT INTO news (title, content, content_type, image_keys, is_active, created_at, updated_at)
      VALUES ('${escapedTitle}', '${escapedContent}', '${content_type}', ${imageKeysArray}, TRUE, '${now}', '${now}')
      RETURNING *
    `);

    return NextResponse.json({
      message: '新闻创建成功',
      news: result.rows[0],
    }, { status: 200 });
  } catch (error) {
    console.error('创建新闻失败:', error);
    return NextResponse.json(
      { error: '创建新闻失败', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}

// 更新新闻
export async function PUT(request: NextRequest) {
  try {
    await ensureAllTables();

    const { id, title, content, content_type, image_keys, is_active } = await request.json();

    if (!id) {
      return NextResponse.json({ error: '新闻ID不能为空' }, { status: 400 });
    }

    const db = await getDb();
    const now = new Date().toISOString();

    const updates = [];
    if (title !== undefined) updates.push(`title = '${title.replace(/'/g, "''")}'`);
    if (content !== undefined) updates.push(`content = '${content.replace(/'/g, "''")}'`);
    if (content_type !== undefined) updates.push(`content_type = '${content_type}'`);
    if (image_keys !== undefined) {
      const imageKeysArray = image_keys.length > 0
        ? `ARRAY[${(image_keys as string[]).map((key: string) => `'${key.replace(/'/g, "''")}'`).join(', ')}]::TEXT[]`
        : "'{}'::TEXT[]";
      updates.push(`image_keys = ${imageKeysArray}`);
    }
    if (is_active !== undefined) updates.push(`is_active = ${is_active}`);
    updates.push(`updated_at = '${now}'`);

    const result = await db.execute(`
      UPDATE news
      SET ${updates.join(', ')}
      WHERE id = ${id}
      RETURNING *
    `);

    if (result.rows.length === 0) {
      return NextResponse.json({ error: '新闻不存在' }, { status: 404 });
    }

    return NextResponse.json({
      message: '新闻更新成功',
      news: result.rows[0],
    }, { status: 200 });
  } catch (error) {
    console.error('更新新闻失败:', error);
    return NextResponse.json(
      { error: '更新新闻失败', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}

// 删除新闻
export async function DELETE(request: NextRequest) {
  try {
    await ensureAllTables();

    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: '新闻ID不能为空' }, { status: 400 });
    }

    const db = await getDb();
    const result = await db.execute(`
      DELETE FROM news WHERE id = ${id}
      RETURNING *
    `);

    if (result.rows.length === 0) {
      return NextResponse.json({ error: '新闻不存在' }, { status: 404 });
    }

    return NextResponse.json({ message: '新闻删除成功' }, { status: 200 });
  } catch (error) {
    console.error('删除新闻失败:', error);
    return NextResponse.json(
      { error: '删除新闻失败', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}
