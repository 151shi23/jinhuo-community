import { NextRequest, NextResponse } from 'next/server';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { postId, userId } = body;

    if (!userId) {
      return NextResponse.json({ error: '请先登录' }, { status: 401 });
    }

    // 付费墙功能暂未启用，直接返回成功
    return NextResponse.json({
      success: true,
      message: '购买成功',
    });
  } catch (error) {
    console.error('购买失败:', error);
    return NextResponse.json({ error: '购买失败' }, { status: 500 });
  }
}
