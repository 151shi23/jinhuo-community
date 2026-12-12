import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { Validator } from '@/lib/security';
import { ensureMcTables } from '@/app/api/mc/lib/ensure-mc-tables';

/**
 * POST /api/mc/bind
 * 模组调用：验证绑定码并完成 MC 账号绑定
 * 
 * 请求体: { bind_code, mc_uuid, mc_username }
 * 响应:   { success, api_key, message }  ← 模组必须保存 api_key 用于后续调用
 * 
 * 认证：无需认证，bind_code 本身就是一次性凭证
 */
export async function POST(request: NextRequest) {
  try {
    await ensureMcTables();

    const body = await request.json();
    const { bind_code, mc_uuid, mc_username } = body;

    // 参数校验
    if (!bind_code || !mc_uuid || !mc_username) {
      return NextResponse.json(
        { error: '缺少必要参数 (bind_code, mc_uuid, mc_username)' },
        { status: 400 }
      );
    }

    // bind_code 格式校验：必须以 mb_ 开头
    if (!bind_code.startsWith('mb_') || bind_code.length < 10) {
      return NextResponse.json(
        { error: '无效的绑定码格式' },
        { status: 400 }
      );
    }

    // mc_uuid 格式校验
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!uuidRegex.test(mc_uuid)) {
      return NextResponse.json(
        { error: '无效的 Minecraft UUID 格式' },
        { status: 400 }
      );
    }

    // mc_username 长度校验
    if (mc_username.length < 1 || mc_username.length > 16) {
      return NextResponse.json(
        { error: '无效的 Minecraft 用户名' },
        { status: 400 }
      );
    }

    const safeBindCode = Validator.sqlString(bind_code);
    const safeMcUuid = Validator.sqlString(mc_uuid);
    const safeMcUsername = Validator.sqlString(mc_username.substring(0, 16));

    const db = await getDb();

    // 检查 mc_uuid 是否已被绑定
    const uuidCheck = await db.execute(`
      SELECT id FROM mc_bindings WHERE mc_uuid = ${safeMcUuid} AND is_active = 1
    `);
    if (uuidCheck.rows.length > 0) {
      return NextResponse.json(
        { error: '该 Minecraft 账号已被绑定' },
        { status: 409 }
      );
    }

    // 查找待绑定的记录（通过 bind_token）
    const tokenRecord = await db.execute(`
      SELECT id, user_id, mc_uuid, mc_token FROM mc_bindings 
      WHERE bind_token = ${safeBindCode} AND is_active = 1
    `);

    if (tokenRecord.rows.length === 0) {
      return NextResponse.json(
        { error: '绑定码无效或已使用' },
        { status: 404 }
      );
    }

    const record = tokenRecord.rows[0];

    // 该绑定码对应的记录已经绑定了 MC 账号
    if (record.mc_uuid) {
      return NextResponse.json(
        { error: '该绑定码已被使用' },
        { status: 409 }
      );
    }

    // 完成绑定：写入 mc_uuid/mc_username，清除 bind_token
    await db.execute(`
      UPDATE mc_bindings SET 
        mc_uuid = ${safeMcUuid},
        mc_username = ${safeMcUsername},
        bind_token = NULL,
        last_used_at = CURRENT_TIMESTAMP
      WHERE id = ${record.id}
    `);

    // 返回 API Key，模组必须保存此值
    return NextResponse.json({
      success: true,
      api_key: record.mc_token,
      message: '绑定成功',
    });
  } catch (error) {
    console.error('[MC] 绑定失败:', error);
    return NextResponse.json({ error: '绑定失败' }, { status: 500 });
  }
}
