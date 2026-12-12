export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';

export async function GET() {
  // 返回当前时间戳，防止缓存
  return NextResponse.json({
    timestamp: Date.now(),
    message: 'No cache configured',
    cache: 'disabled'
  }, {
    headers: {
      'Cache-Control': 'no-cache, no-store, must-revalidate',
      'Pragma': 'no-cache',
      'Expires': '0',
    },
  });
}
