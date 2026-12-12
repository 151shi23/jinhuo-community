export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureAllTables } from '../lib/ensure-tables';

export async function GET(request: NextRequest) {
  try {
    // 确保所有表存在
    await ensureAllTables();

    const { searchParams } = new URL(request.url);
    const email = searchParams.get('email');

    if (!email) {
      return NextResponse.json({ error: '邮箱参数缺失' }, { status: 400 });
    }

    const db = await getDb();
    const result = await db.execute(
      `SELECT * FROM verification_codes WHERE email = '${email}' ORDER BY created_at DESC LIMIT 5`
    );

    return NextResponse.json({ codes: result.rows }, { status: 200 });
  } catch (error) {
    console.error('查询验证码失败:', error);
    return NextResponse.json(
      { error: '查询验证码失败', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}
