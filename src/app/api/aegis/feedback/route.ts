/**
 * AEGIS 学习反馈 API
 * POST /api/aegis/feedback
 */

import { NextRequest, NextResponse } from 'next/server';
import { aegis } from '@/lib/aegis';
import { AEGIS_ACTIONS, type AegisAction } from '@/lib/aegis-schema';

// 管理员邮箱白名单
const ADMIN_EMAILS = new Set(['techsupport@example.com']);

// 从请求中提取用户信息
function extractUserFromRequest(request: NextRequest): { userId?: number; email?: string } {
  const cookieHeader = request.headers.get('cookie');
  if (cookieHeader) {
    const userMatch = cookieHeader.match(/user=([^;]+)/);
    if (userMatch) {
      try {
        const user = JSON.parse(decodeURIComponent(userMatch[1]));
        return { userId: user.id, email: user.email };
      } catch {}
    }
  }
  return {};
}

/**
 * POST /api/aegis/feedback
 * Body: { learningDataId, wasCorrect, correctedAction? }
 */
export async function POST(request: NextRequest) {
  try {
    const { email: operatorEmail } = extractUserFromRequest(request);
    
    // 仅管理员可提交反馈
    if (!ADMIN_EMAILS.has(operatorEmail ?? '')) {
      return NextResponse.json(
        { error: '无权限提交反馈，仅管理员可操作' },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { learningDataId, wasCorrect, correctedAction } = body;

    if (!learningDataId || typeof wasCorrect !== 'boolean') {
      return NextResponse.json(
        { error: '缺少必填字段: learningDataId, wasCorrect' },
        { status: 400 }
      );
    }

    // 验证correctedAction
    if (correctedAction && !Object.values(AEGIS_ACTIONS).includes(correctedAction)) {
      return NextResponse.json(
        { error: `无效的动作类型，可选值: ${Object.values(AEGIS_ACTIONS).join(', ')}` },
        { status: 400 }
      );
    }

    await aegis.provideFeedback(
      learningDataId,
      wasCorrect,
      correctedAction as AegisAction | undefined
    );

    return NextResponse.json({
      success: true,
      message: '反馈已提交，模型将根据反馈进行学习',
    });
  } catch (error) {
    console.error('[API] 提交学习反馈失败:', error);
    return NextResponse.json(
      { error: '服务器错误' },
      { status: 500 }
    );
  }
}
