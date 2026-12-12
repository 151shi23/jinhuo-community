export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureAllTables } from '../../lib/ensure-tables';

export async function GET(request: NextRequest) {
  try {
    // 确保所有表存在
    await ensureAllTables();

    const searchParams = request.nextUrl.searchParams;
    const userId = searchParams.get('userId');
    const periodType = searchParams.get('periodType');

    const db = await getDb();

    let query = `
      SELECT rh.*, u.email as user_email
      FROM reward_histories rh
      LEFT JOIN users u ON rh.user_id = u.id
    `;

    const conditions = [];
    if (userId) {
      conditions.push(`rh.user_id = ${userId}`);
    }
    if (periodType) {
      conditions.push(`rh.period_type = '${periodType}'`);
    }

    if (conditions.length > 0) {
      query += ' WHERE ' + conditions.join(' AND ');
    }

    query += ' ORDER BY rh.created_at DESC';

    const result = await db.execute(query);

    return NextResponse.json({ histories: result.rows }, { status: 200 });
  } catch (error) {
    console.error('获取奖励发放历史失败:', error);
    const errorMessage = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ error: '获取奖励发放历史失败', details: errorMessage }, { status: 500 });
  }
}
