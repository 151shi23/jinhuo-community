export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureAllTables } from '../../lib/ensure-tables';

// 预定义的热门搜索关键词（可根据需要调整）
const DEFAULT_HOT_KEYWORDS = [
  '模组推荐',
  '新手教程',
  '建筑作品',
  '资源分享',
  '技术问题',
  '插件推荐',
  '服务器搭建',
  '材质包',
  '皮肤分享',
  '地图推荐',
];

// 确保搜索记录表存在
async function ensureSearchRecordsTable() {
  const db = await getDb();
  const checkTable = await db.execute(`
    SELECT EXISTS (
      SELECT FROM information_schema.tables
      WHERE table_schema = 'public'
      AND table_name = 'search_records'
    );
  `);
  
  if (!checkTable?.rows?.[0]?.exists) {
    await db.execute(`
      CREATE TABLE search_records (
        id SERIAL PRIMARY KEY,
        keyword VARCHAR(100) NOT NULL,
        user_id INTEGER,
        created_at TIMESTAMP DEFAULT NOW()
      )
    `);
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_search_records_keyword ON search_records(keyword)`);
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_search_records_created_at ON search_records(created_at)`);
  }
}

export async function GET() {
  try {
    await ensureAllTables();
    await ensureSearchRecordsTable();
    
    const db = await getDb();
    
    // 尝试从搜索记录表获取热门搜索
    const checkTableResult = await db.execute(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables
        WHERE table_schema = 'public'
        AND table_name = 'search_records'
      );
    `);
    
    const tableExists = checkTableResult?.rows?.[0]?.exists;
    
    if (tableExists) {
      // 从搜索记录统计热门搜索
      const result = await db.execute(`
        SELECT keyword, COUNT(*) as count
        FROM search_records
        WHERE created_at > NOW() - INTERVAL '7 days'
        GROUP BY keyword
        ORDER BY count DESC
        LIMIT 10
      `);
      
      if (result?.rows && result.rows.length > 0) {
        const hotKeywords = result.rows.map((row: any) => ({
          keyword: row.keyword,
          count: parseInt(row.count),
        }));
        return NextResponse.json({
          success: true,
          keywords: hotKeywords,
          source: 'user_searches',
        });
      }
    }
    
    // 如果没有搜索记录表或没有数据，尝试从热门帖子提取关键词
    const postsResult = await db.execute(`
      SELECT title, content
      FROM posts
      WHERE status = 'approved'
      ORDER BY likes DESC
      LIMIT 20
    `);
    
    if (postsResult?.rows && postsResult.rows.length > 0) {
      // 从帖子标题提取关键词
      const titleKeywords = new Map<string, number>();
      
      postsResult.rows.forEach((post: any) => {
        if (post.title) {
          // 简单分词：按空格和标点分割，提取2-4字的词
          const words = post.title.split(/[\s,，。！？!?.、:：;；""''「」【】()（）]+/);
          words.forEach((word: string) => {
            const trimmed = word.trim();
            // 过滤掉太短或太长的词
            if (trimmed.length >= 2 && trimmed.length <= 8) {
              titleKeywords.set(trimmed, (titleKeywords.get(trimmed) || 0) + 1);
            }
          });
        }
      });
      
      // 按出现次数排序，取前10个
      const sortedKeywords = Array.from(titleKeywords.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 10)
        .map(([keyword, count]) => ({ keyword, count }));
      
      if (sortedKeywords.length > 0) {
        return NextResponse.json({
          success: true,
          keywords: sortedKeywords,
          source: 'posts_titles',
        });
      }
    }
    
    // 兜底：返回预定义的热门搜索
    return NextResponse.json({
      success: true,
      keywords: DEFAULT_HOT_KEYWORDS.map((keyword, index) => ({
        keyword,
        count: DEFAULT_HOT_KEYWORDS.length - index, // 模拟热度
      })),
      source: 'default',
    });
  } catch (error) {
    console.error('获取热门搜索失败:', error);
    return NextResponse.json({
      success: true,
      keywords: DEFAULT_HOT_KEYWORDS.map((keyword, index) => ({
        keyword,
        count: DEFAULT_HOT_KEYWORDS.length - index,
      })),
      source: 'fallback',
    });
  }
}
