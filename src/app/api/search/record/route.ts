import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { keyword, userId } = body;
    
    if (!keyword || !keyword.trim()) {
      return NextResponse.json({ error: '关键词不能为空' }, { status: 400 });
    }
    
    const db = await getDb();
    
    // 确保 search_records 表存在
    const checkTableResult = await db.execute(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables
        WHERE table_schema = 'public'
        AND table_name = 'search_records'
      );
    `);
    
    const tableExists = checkTableResult?.rows?.[0]?.exists;
    
    if (!tableExists) {
      // 创建搜索记录表
      await db.execute(`
        CREATE TABLE search_records (
          id SERIAL PRIMARY KEY,
          keyword VARCHAR(100) NOT NULL,
          user_id INTEGER,
          created_at TIMESTAMP DEFAULT NOW()
        )
      `);
      // 创建索引加速查询
      await db.execute(`CREATE INDEX idx_search_records_keyword ON search_records(keyword)`);
      await db.execute(`CREATE INDEX idx_search_records_created_at ON search_records(created_at)`);
      console.log('search_records 表创建成功');
    }
    
    // 插入搜索记录
    const escapedKeyword = keyword.trim().replace(/'/g, "''");
    await db.execute(`
      INSERT INTO search_records (keyword, user_id, created_at)
      VALUES ('${escapedKeyword}', ${userId ? parseInt(userId) : 'NULL'}, NOW())
    `);
    
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('记录搜索失败:', error);
    return NextResponse.json({ error: '记录搜索失败' }, { status: 500 });
  }
}
