/**
 * 免责声明同意API
 */

export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureMusicTables } from '@/app/api/lib/music-schema';

export async function GET(request: NextRequest) {
  try {
    await ensureMusicTables();
    
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get('userId');

    if (!userId) {
      return NextResponse.json({ error: '缺少用户ID' }, { status: 400 });
    }

    const db = await getDb();
    
    const result = await db.execute(`
      SELECT * FROM music_disclaimer_agreements WHERE user_id = ${userId}
    `);

    return NextResponse.json({
      success: true,
      agreed: result.rows.length > 0,
    });
  } catch (error) {
    console.error('检查免责声明状态失败:', error);
    return NextResponse.json({ error: '检查失败' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    await ensureMusicTables();
    
    const body = await request.json();
    const { userId } = body;

    if (!userId) {
      return NextResponse.json({ error: '缺少用户ID' }, { status: 400 });
    }

    const db = await getDb();
    
    await db.execute(`
      INSERT INTO music_disclaimer_agreements (user_id)
      VALUES (${userId})
      ON CONFLICT (user_id) DO NOTHING
    `);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('记录免责声明同意失败:', error);
    return NextResponse.json({ error: '操作失败' }, { status: 500 });
  }
}
