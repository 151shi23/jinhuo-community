import { NextRequest, NextResponse } from 'next/server';
import { sendEmail } from '../lib/email-sender';

/**
 * 测试邮件发送
 * POST /api/test-email
 * Body: { to: string[], subject: string, html?: string, text?: string }
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { to, subject, html, text } = body;

    if (!to || !Array.isArray(to) || to.length === 0) {
      return NextResponse.json(
        { error: '缺少收件人邮箱列表' },
        { status: 400 }
      );
    }

    if (!subject) {
      return NextResponse.json(
        { error: '缺少邮件主题' },
        { status: 400 }
      );
    }

    const success = await sendEmail({ to, subject, html, text });

    if (success) {
      return NextResponse.json(
        { message: '测试邮件发送成功', to, subject },
        { status: 200 }
      );
    } else {
      return NextResponse.json(
        { error: '测试邮件发送失败' },
        { status: 500 }
      );
    }
  } catch (error) {
    console.error('测试邮件发送失败:', error);
    return NextResponse.json(
      { error: '测试邮件发送失败', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}
