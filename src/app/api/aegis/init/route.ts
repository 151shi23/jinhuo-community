/**
 * AEGIS 初始化 API
 * POST /api/aegis/init
 */

export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { aegis } from '@/lib/aegis';

export async function POST(request: NextRequest) {
  try {
    const result = await aegis.initialize();
    
    if (!result.success) {
      return NextResponse.json(
        { error: result.error || '初始化失败' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: 'AEGIS智能安全系统初始化完成',
    });
  } catch (error) {
    console.error('[API] AEGIS初始化失败:', error);
    return NextResponse.json(
      { error: '服务器错误' },
      { status: 500 }
    );
  }
}

export async function GET() {
  try {
    const stats = await aegis.getStats();
    return NextResponse.json({
      success: true,
      status: 'operational',
      stats,
    });
  } catch (error) {
    console.error('[API] 获取AEGIS状态失败:', error);
    return NextResponse.json(
      { error: '服务器错误' },
      { status: 500 }
    );
  }
}
