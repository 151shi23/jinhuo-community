export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureAllTables } from '../../lib/ensure-tables';

// GET: 查询签到状态
export async function GET(request: NextRequest) {
  try {
    await ensureAllTables();

    const authHeader = request.headers.get('authorization');
    const userId = authHeader?.replace('Bearer ', '');

    if (!userId) {
      return NextResponse.json({ error: '未登录' }, { status: 401 });
    }

    const db = await getDb();
    const safeUserId = parseInt(userId);

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayStr = today.toISOString().split('T')[0];

    const checkResult = await db.execute(`
      SELECT id FROM user_sign_ins 
      WHERE user_id = ${safeUserId} 
        AND sign_in_date >= '${todayStr}'
    `);

    // 获取用户当前经验值
    const userResult = await db.execute(
      `SELECT experience FROM users WHERE id = ${safeUserId}`
    );

    // 获取总签到天数
    const streakResult = await db.execute(`
      SELECT COUNT(*) as count FROM user_sign_ins 
      WHERE user_id = ${safeUserId}
    `);

    return NextResponse.json({
      success: true,
      hasSignedInToday: (checkResult?.rows?.length ?? 0) > 0,
      currentExperience: userResult?.rows?.[0]?.experience || 0,
      totalSignInDays: parseInt(String(streakResult?.rows?.[0]?.count || '0')),
    });
  } catch (error) {
    console.error('查询签到状态失败:', error);
    return NextResponse.json({ error: '查询签到状态失败' }, { status: 500 });
  }
}

// POST: 执行签到
export async function POST(request: NextRequest) {
  try {
    await ensureAllTables();

    const authHeader = request.headers.get('authorization');
    const userId = authHeader?.replace('Bearer ', '');

    if (!userId) {
      return NextResponse.json({ error: '未登录' }, { status: 401 });
    }

    const db = await getDb();
    const safeUserId = parseInt(userId);

    // 检查今日是否已签到
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayStr = today.toISOString().split('T')[0];

    const checkResult = await db.execute(`
      SELECT id FROM user_sign_ins 
      WHERE user_id = ${safeUserId} 
        AND sign_in_date >= '${todayStr}'
    `);

    if (checkResult?.rows?.length > 0) {
      return NextResponse.json({ 
        success: true, 
        experienceGained: false,
        message: '今日已签到',
        currentExperience: 0,
      });
    }

    // 插入签到记录
    await db.execute(`
      INSERT INTO user_sign_ins (user_id, sign_in_date, experience_gained)
      VALUES (${safeUserId}, '${todayStr}', 5)
    `);

    // 增加用户经验值
    await db.execute(`
      UPDATE users SET experience = COALESCE(experience, 0) + 5 WHERE id = ${safeUserId}
    `);

    // 获取当前经验值
    const userResult = await db.execute(
      `SELECT experience FROM users WHERE id = ${safeUserId}`
    );
    const currentExperience = userResult?.rows?.[0]?.experience || 0;

    return NextResponse.json({
      success: true,
      experienceGained: true,
      message: '签到成功，获得 5 经验值',
      currentExperience,
    });
  } catch (error) {
    console.error('签到失败:', error);
    return NextResponse.json({ error: '签到失败' }, { status: 500 });
  }
}
