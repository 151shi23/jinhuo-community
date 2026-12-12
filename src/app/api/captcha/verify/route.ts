import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureAllTables } from '../../lib/ensure-tables';

/**
 * 人机验证成功回调
 * POST /api/captcha/verify
 * Body: { email: string, success: boolean, captchaType: string }
 */
export async function POST(request: NextRequest) {
  try {
    await ensureAllTables();

    const { email, success, captchaType } = await request.json();

    if (!email) {
      return NextResponse.json({ error: '缺少邮箱参数' }, { status: 400 });
    }

    const db = await getDb();

    // 记录验证日志
    await db.execute(`
      INSERT INTO captcha_logs (email, success, captcha_type, created_at)
      VALUES ('${email.replace(/'/g, "''")}', ${success}, '${captchaType}', NOW())
    `);

    if (success) {
      return NextResponse.json({
        message: '验证成功',
        verified: true
      }, { status: 200 });
    } else {
      return NextResponse.json({
        message: '验证失败',
        verified: false
      }, { status: 200 });
    }

  } catch (error) {
    console.error('人机验证记录失败:', error);
    return NextResponse.json(
      { error: '记录失败', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}
