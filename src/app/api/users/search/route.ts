export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureAllTables } from '@/app/api/lib/ensure-tables';

export async function GET(request: NextRequest) {
  try {
    await ensureAllTables();
    
    const searchParams = request.nextUrl.searchParams;
    const query = searchParams.get('q') || '';
    
    if (!query.trim()) {
      return NextResponse.json({ success: true, users: [] });
    }

    const db = await getDb();
    
    // 搜索用户名或邮箱
    const result = await db.execute(`
      SELECT id, email, username, avatar
      FROM users
      WHERE 
        email ILIKE '%${query.replace(/'/g, "''")}%'
        OR username ILIKE '%${query.replace(/'/g, "''")}%'
      ORDER BY 
        CASE 
          WHEN email ILIKE '${query.replace(/'/g, "''")}%' THEN 1
          WHEN username ILIKE '${query.replace(/'/g, "''")}%' THEN 2
          ELSE 3
        END
      LIMIT 10
    `);

    const users = (result?.rows || []).map((row: any) => ({
      id: row.id,
      email: row.email,
      username: row.username,
      avatar: row.avatar,
    }));

    return NextResponse.json({ success: true, users });
  } catch (error) {
    console.error('搜索用户失败:', error);
    return NextResponse.json({ success: false, error: '搜索失败' }, { status: 500 });
  }
}
