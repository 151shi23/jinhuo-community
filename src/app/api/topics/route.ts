export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureAllTables } from '../lib/ensure-tables';

// 获取话题列表
export async function GET(request: NextRequest) {
  try {
    await ensureAllTables();
    
    const searchParams = request.nextUrl.searchParams;
    const search = searchParams.get('search') || '';
    const hot = searchParams.get('hot') === 'true';
    const limit = parseInt(searchParams.get('limit') || '20');
    
    const db = await getDb();
    
    let query = `
      SELECT id, name, description, post_count, follow_count, is_hot, is_official, created_at
      FROM topics
      WHERE status = 'active'
    `;
    
    if (search) {
      query += ` AND name ILIKE '%${search.replace(/'/g, "''")}%'`;
    }
    
    if (hot) {
      query += ` ORDER BY is_hot DESC, post_count DESC`;
    } else {
      query += ` ORDER BY post_count DESC`;
    }
    
    query += ` LIMIT ${limit}`;
    
    const result = await db.execute(query);
    
    const topics = (result?.rows || []).map((row: any) => ({
      id: row.id,
      name: row.name,
      description: row.description,
      postCount: row.post_count,
      followCount: row.follow_count,
      isHot: row.is_hot,
      isOfficial: row.is_official,
      createdAt: row.created_at,
    }));

    return NextResponse.json({ success: true, topics });
  } catch (error) {
    console.error('获取话题失败:', error);
    return NextResponse.json({ success: false, error: '获取失败' }, { status: 500 });
  }
}

// 创建新话题
export async function POST(request: NextRequest) {
  try {
    await ensureAllTables();
    
    const body = await request.json();
    const { name, description, creatorId } = body;
    
    if (!name || !creatorId) {
      return NextResponse.json({ error: '缺少必填字段' }, { status: 400 });
    }
    
    // 清理话题名称（移除#号）
    const topicName = name.startsWith('#') ? name.slice(1) : name;
    
    const db = await getDb();
    
    // 检查是否已存在
    const existing = await db.execute(`
      SELECT id FROM topics WHERE name = '${topicName.replace(/'/g, "''")}'
    `);
    
    if (existing.rows.length > 0) {
      return NextResponse.json({ 
        success: true, 
        topic: {
          id: existing.rows[0].id,
          name: topicName,
        }
      });
    }
    
    // 创建新话题
    const result = await db.execute(`
      INSERT INTO topics (name, description, creator_id, post_count)
      VALUES ('${topicName.replace(/'/g, "''")}', ${description ? `'${description.replace(/'/g, "''")}'` : 'NULL'}, ${creatorId}, 0)
      RETURNING id, name
    `);
    
    const topic = result?.rows?.[0];
    
    return NextResponse.json({ 
      success: true, 
      topic: {
        id: topic.id,
        name: topic.name,
      }
    });
  } catch (error) {
    console.error('创建话题失败:', error);
    return NextResponse.json({ success: false, error: '创建失败' }, { status: 500 });
  }
}
