export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureAllTables } from '../../lib/ensure-tables';
import { JWT, Validator } from '@/lib/security';

/**
 * GET /api/user/privacy
 * 获取当前用户的防打扰模式设置
 */
export async function GET(request: NextRequest) {
  try {
    await ensureAllTables();

    // 验证 JWT token
    const authHeader = request.headers.get('authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return NextResponse.json({ error: '未授权' }, { status: 401 });
    }

    const token = authHeader.substring(7);
    const payload = await JWT.verify(token);
    if (!payload || !payload.userId) {
      return NextResponse.json({ error: '无效的 token' }, { status: 401 });
    }

    const userId = payload.userId;
    if (!Validator.isPositiveInteger(userId)) {
      return NextResponse.json({ error: '无效的用户ID' }, { status: 400 });
    }
    const safeUserId = Validator.parsePositiveInt(userId);

    const db = await getDb();

    // 获取用户的 privacy_mode 设置
    const result = await db.execute(
      `SELECT privacy_mode FROM users WHERE id = ${safeUserId}`
    );

    if (!result || result.rows.length === 0) {
      return NextResponse.json({ error: '用户不存在' }, { status: 404 });
    }

    const user = result.rows[0];
    // 默认开启防打扰模式
    const privacyMode = user.privacy_mode !== false && user.privacy_mode !== 'false';

    return NextResponse.json({
      success: true,
      privacy_mode: privacyMode,
    });
  } catch (error) {
    console.error('获取防打扰设置失败:', error);
    return NextResponse.json({ error: '获取设置失败' }, { status: 500 });
  }
}

/**
 * POST /api/user/privacy
 * 更新防打扰模式设置
 */
export async function POST(request: NextRequest) {
  try {
    await ensureAllTables();

    // 验证 JWT token
    const authHeader = request.headers.get('authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return NextResponse.json({ error: '未授权' }, { status: 401 });
    }

    const token = authHeader.substring(7);
    const payload = await JWT.verify(token);
    if (!payload || !payload.userId) {
      return NextResponse.json({ error: '无效的 token' }, { status: 401 });
    }

    const userId = payload.userId;
    if (!Validator.isPositiveInteger(userId)) {
      return NextResponse.json({ error: '无效的用户ID' }, { status: 400 });
    }
    const safeUserId = Validator.parsePositiveInt(userId);

    const body = await request.json();
    const { privacy_mode } = body;

    if (typeof privacy_mode !== 'boolean') {
      return NextResponse.json({ error: 'privacy_mode 必须是布尔值' }, { status: 400 });
    }

    const db = await getDb();
    const now = new Date().toISOString();

    // 更新用户的 privacy_mode 设置
    await db.execute(
      `UPDATE users SET privacy_mode = ${privacy_mode}, updated_at = '${now}' WHERE id = ${safeUserId}`
    );

    return NextResponse.json({
      success: true,
      message: privacy_mode ? '防打扰模式已开启' : '防打扰模式已关闭',
      privacy_mode: privacy_mode,
    });
  } catch (error) {
    console.error('更新防打扰设置失败:', error);
    return NextResponse.json({ error: '更新设置失败' }, { status: 500 });
  }
}
