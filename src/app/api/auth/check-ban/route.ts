export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';

export async function GET(request: NextRequest) {
  try {
    // 简化版：直接返回未封禁
    // 如果需要封禁功能，需要先在数据库中添加相关字段
    return NextResponse.json({ 
      isBanned: false,
      reason: '',
      bannedAt: null,
    });
  } catch (error) {
    console.error('Check ban error:', error);
    return NextResponse.json({ isBanned: false });
  }
}
