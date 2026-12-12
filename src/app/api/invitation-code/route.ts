export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureAllTables } from '../lib/ensure-tables';

// 生成6位数字邀请码
function generateInvitationCode(): string {
  const code = Math.floor(100000 + Math.random() * 900000).toString();
  return code;
}

// GET: 获取邀请码和抽奖次数
export async function GET(request: NextRequest) {
  try {
    await ensureAllTables();
    const db = await getDb();
    const searchParams = request.nextUrl.searchParams;
    const userId = searchParams.get('userId');

    if (!userId) {
      return NextResponse.json({ error: '缺少用户ID' }, { status: 400 });
    }

    // 获取邀请码和邀请人数
    const codeResult = await db.execute(
      `SELECT code, invite_count FROM invitation_codes WHERE user_id = ${userId}`
    );

    // 获取抽奖信息
    const lotteryInfoResult = await db.execute(
      `SELECT lottery_times FROM user_lottery_info WHERE user_id = ${userId}`
    );

    const codeInfo = codeResult.rows[0];
    const lotteryInfo = lotteryInfoResult.rows[0];

    // 即使没有邀请码，也返回抽奖信息
    return NextResponse.json({
      success: true,
      code: codeInfo?.code || null,
      inviteCount: codeInfo?.invite_count || 0,
      lotteryTimes: lotteryInfo?.lottery_times || 0,
    });

  } catch (error) {
    console.error('获取邀请码失败:', error);
    return NextResponse.json(
      { error: '获取邀请码失败', message: error instanceof Error ? error.message : '未知错误' },
      { status: 500 }
    );
  }
}

// POST: 为用户创建邀请码
export async function POST(request: NextRequest) {
  try {
    await ensureAllTables();
    const db = await getDb();
    const { userId } = await request.json();

    if (!userId) {
      return NextResponse.json({ error: '缺少用户ID' }, { status: 400 });
    }

    // 检查是否已有邀请码
    const existingCode = await db.execute(
      `SELECT code FROM invitation_codes WHERE user_id = ${userId}`
    );

    if (existingCode.rows.length > 0) {
      return NextResponse.json({ error: '用户已有邀请码' }, { status: 400 });
    }

    // 生成邀请码
    let code = generateInvitationCode();

    // 确保邀请码唯一
    while (true) {
      const checkCode = await db.execute(
        `SELECT code FROM invitation_codes WHERE code = '${code}'`
      );
      if (checkCode.rows.length === 0) break;
      code = generateInvitationCode();
    }

    // 创建邀请码记录
    await db.execute(
      `INSERT INTO invitation_codes (user_id, code) VALUES (${userId}, '${code}')`
    );

    // 创建抽奖信息记录
    await db.execute(
      `INSERT INTO user_lottery_info (user_id, lottery_times) VALUES (${userId}, 1)`
    );

    return NextResponse.json({ success: true, code });

  } catch (error) {
    console.error('创建邀请码失败:', error);
    return NextResponse.json(
      { error: '创建邀请码失败', message: error instanceof Error ? error.message : '未知错误' },
      { status: 500 }
    );
  }
}
