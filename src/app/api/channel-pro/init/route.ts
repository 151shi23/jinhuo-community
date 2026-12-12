export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { ensureChannelProTables } from '@/lib/db-channel-pro';

// 初始化数据库表
export async function POST() {
  try {
    await ensureChannelProTables();
    return NextResponse.json({ success: true, message: '数据库表初始化完成' });
  } catch (error) {
    console.error('初始化失败:', error);
    return NextResponse.json({ 
      success: false, 
      error: error instanceof Error ? error.message : '初始化失败' 
    }, { status: 500 });
  }
}

export async function GET() {
  try {
    await ensureChannelProTables();
    return NextResponse.json({ success: true, message: '数据库表已就绪' });
  } catch (error) {
    console.error('检查失败:', error);
    return NextResponse.json({ 
      success: false, 
      error: error instanceof Error ? error.message : '检查失败' 
    }, { status: 500 });
  }
}
