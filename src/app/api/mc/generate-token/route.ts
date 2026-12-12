import { NextRequest, NextResponse } from 'next/server';
import { JWT, Validator } from '@/lib/security';
import { getDb } from '@/lib/db';
import { ensureMcTables } from '@/app/api/mc/lib/ensure-mc-tables';
import crypto from 'crypto';

/**
 * POST /api/mc/generate-token
 * 论坛用户生成 MC 绑定码
 * 
 * 返回 bind_code (mb_xxx) 给用户，用于在游戏内输入
 * 同时生成 api_key (mc_xxx) 存入数据库，绑定成功后返回给模组
 * 
 * 认证：JWT（论坛端调用）
 */
export async function POST(request: NextRequest) {
  try {
    await ensureMcTables();

    // JWT 认证
    const authHeader = request.headers.get('authorization');
    const token = JWT.extractFromHeader(authHeader);
    if (!token) {
      return NextResponse.json({ error: '请先登录' }, { status: 401 });
    }

    let payload;
    try {
      payload = await JWT.verify(token);
    } catch {
      return NextResponse.json({ error: '登录已过期，请重新登录' }, { status: 401 });
    }

    if (!payload?.userId) {
      return NextResponse.json({ error: '无效的登录状态' }, { status: 401 });
    }

    const userId = Validator.parsePositiveInt(String(payload.userId));
    if (!userId) {
      return NextResponse.json({ error: '无效的用户ID' }, { status: 400 });
    }

    const db = await getDb();

    // 检查是否已有绑定
    const existing = await db.execute(`
      SELECT id, mc_uuid, mc_username, mc_token, bind_token 
      FROM mc_bindings 
      WHERE user_id = ${userId} AND is_active = 1
    `);

    if (existing.rows.length > 0) {
      const binding = existing.rows[0];

      // 已绑定 MC 账号
      if (binding.mc_uuid) {
        return NextResponse.json({
          success: true,
          already_bound: true,
          binding: {
            mc_username: binding.mc_username,
            mc_uuid: binding.mc_uuid,
          },
          message: '已绑定MC账号',
        });
      }

      // 已生成绑定码但尚未在游戏内绑定
      // 更新 bind_token 和 mc_token（重新生成）
      const newBindToken = `mb_${crypto.randomBytes(16).toString('hex')}`;
      const newApiKey = `mc_${crypto.randomBytes(24).toString('hex')}`;
      const safeBindToken = Validator.sqlString(newBindToken);
      const safeApiKey = Validator.sqlString(newApiKey);

      await db.execute(`
        UPDATE mc_bindings SET bind_token = ${safeBindToken}, mc_token = ${safeApiKey}
        WHERE id = ${binding.id}
      `);

      return NextResponse.json({
        success: true,
        already_bound: false,
        bind_code: newBindToken,
        message: '请在游戏内输入绑定指令',
      });
    }

    // 首次生成：同时创建 bind_code 和 api_key
    const bindCode = `mb_${crypto.randomBytes(16).toString('hex')}`;
    const apiKey = `mc_${crypto.randomBytes(24).toString('hex')}`;
    const safeBindCode = Validator.sqlString(bindCode);
    const safeApiKey = Validator.sqlString(apiKey);

    await db.execute(`
      INSERT INTO mc_bindings (user_id, bind_token, mc_token, is_active)
      VALUES (${userId}, ${safeBindCode}, ${safeApiKey}, 1)
    `);

    return NextResponse.json({
      success: true,
      already_bound: false,
      bind_code: bindCode,
      message: '请在游戏内输入绑定指令',
    });
  } catch (error) {
    console.error('[MC] generate-token 错误:', error);
    return NextResponse.json({ error: '服务器内部错误' }, { status: 500 });
  }
}
