export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureAllTables } from '@/app/api/lib/ensure-tables';

/**
 * 每日经验获取接口
 * 用户每日访问论坛网站可自动+3经验
 */
export async function POST(request: NextRequest) {
  try {
    await ensureAllTables();

    const authHeader = request.headers.get('Authorization');
    if (!authHeader) {
      return NextResponse.json({ error: '未授权' }, { status: 401 });
    }

    const userId = parseInt(authHeader.replace('Bearer ', ''));
    if (isNaN(userId)) {
      return NextResponse.json({ error: '无效的用户ID' }, { status: 401 });
    }

    const db = await getDb();

    // 获取用户当前经验和上次获取经验日期
    const userResult = await db.execute(
      `SELECT experience, last_experience_date FROM users WHERE id = ${userId}`
    );

    if (userResult.rows.length === 0) {
      return NextResponse.json({ error: '用户不存在' }, { status: 404 });
    }

    const user = userResult.rows[0] as any;
    const today = new Date().toISOString().split('T')[0]; // 今天的日期（YYYY-MM-DD格式）
    const lastExperienceDate = user.last_experience_date
      ? new Date(user.last_experience_date as any).toISOString().split('T')[0]
      : null;

    let experienceGained = false;
    let newExperience = (user.experience || 0) as number;
    let message = '今天已经获取过经验了，明天再来吧！';

    // 检查今天是否已经获取过经验
    if (lastExperienceDate !== today) {
      // 今天还没有获取过，给予3点经验
      newExperience += 3;
      experienceGained = true;
      message = '成功获得3点经验值！';

      // 更新用户的经验和最后获取经验日期
      await db.execute(
        `UPDATE users
         SET experience = ${newExperience},
             last_experience_date = '${today}',
             updated_at = NOW()
         WHERE id = ${userId}`
      );
    }

    return NextResponse.json({
      success: true,
      experienceGained,
      message,
      currentExperience: newExperience,
      experienceAdded: experienceGained ? 3 : 0,
    });
  } catch (error) {
    console.error('获取每日经验失败:', error);
    return NextResponse.json(
      { error: '获取每日经验失败' },
      { status: 500 }
    );
  }
}

/**
 * 获取用户当前经验
 */
export async function GET(request: NextRequest) {
  try {
    await ensureAllTables();

    const authHeader = request.headers.get('Authorization');
    if (!authHeader) {
      return NextResponse.json({ error: '未授权' }, { status: 401 });
    }

    const userId = parseInt(authHeader.replace('Bearer ', ''));
    if (isNaN(userId)) {
      return NextResponse.json({ error: '无效的用户ID' }, { status: 401 });
    }

    const db = await getDb();

    const result = await db.execute(
      `SELECT experience, last_experience_date FROM users WHERE id = ${userId}`
    );

    if (result.rows.length === 0) {
      return NextResponse.json({ error: '用户不存在' }, { status: 404 });
    }

    const user = result.rows[0] as any;
    const today = new Date().toISOString().split('T')[0];
    const lastExperienceDate = user.last_experience_date
      ? new Date(user.last_experience_date as any).toISOString().split('T')[0]
      : null;
    const canGainExperience = lastExperienceDate !== today;

    return NextResponse.json({
      success: true,
      experience: user.experience || 0,
      lastExperienceDate: user.last_experience_date,
      canGainExperience,
    });
  } catch (error) {
    console.error('获取用户经验失败:', error);
    return NextResponse.json(
      { error: '获取用户经验失败' },
      { status: 500 }
    );
  }
}
