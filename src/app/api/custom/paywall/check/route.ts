import { NextRequest, NextResponse } from 'next/server';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { postId, userId } = body;

    // 默认不设付费墙，直接返回未购买状态即可访问
    return NextResponse.json({
      success: true,
      purchased: false,
      price: 0,
    });
  } catch (error) {
    console.error('检查付费墙失败:', error);
    return NextResponse.json({ error: '检查失败' }, { status: 500 });
  }
}
