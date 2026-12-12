export const dynamic = 'force-dynamic';

/**
 * 安卓 App 端 - 确认核销（两阶段核销：第二阶段·成功路径）
 *
 * POST /api/app/activation/confirm
 * Body: { "operation_token": "verify 返回的一次性令牌" }
 *
 * App 功能执行成功后调用，将激活码标记为已核销（扣除）。
 * 幂等：网络重试重复 confirm 时，若已核销则返回相同成功结果，不会二次扣码。
 */

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { toRows } from '@/lib/db/rows';
import { ensureActivationTables } from '@/app/api/lib/ensure-activation-tables';
import {
  verifyAppSignature,
  checkAppRateLimit,
  getRequestIp,
  isValidOperationToken,
  hmacOperationToken,
  logAppAction,
} from '@/lib/activation/core';
import type { AppDatabase } from '@/lib/activation/core';

function fail(code: string, message: string, status = 200) {
  return NextResponse.json({ success: false, code, message }, { status });
}

export async function POST(request: NextRequest) {
  const ip = getRequestIp(request);
  let appId = '';
  let db: AppDatabase | null = null;
  try {
    await ensureActivationTables();
    db = await getDb();

    const rawBody = await request.text();
    const auth = await verifyAppSignature(db, request, rawBody);
    if (!auth.ok) {
      return NextResponse.json(
        { success: false, code: auth.code, message: auth.error },
        { status: auth.status }
      );
    }
    appId = auth.appId;

    if (!checkAppRateLimit(request, appId, 'confirm', 60, 300)) {
      return fail('RATE_LIMITED', '请求过于频繁', 429);
    }

    let body: Record<string, unknown> = {};
    if (rawBody) {
      try {
        body = JSON.parse(rawBody);
      } catch {
        body = {};
      }
    }

    if (!isValidOperationToken(body.operation_token)) {
      return fail('INVALID_TOKEN', 'operation_token 无效');
    }

    const tokenHash = hmacOperationToken(body.operation_token);

    // 原子核销：仅 locked + token 匹配时可核销
    const redeemed = toRows(
      await db.execute(
        `UPDATE activation_codes
         SET status = 'redeemed', redeemed_at = NOW(), redeem_count = redeem_count + 1
         WHERE operation_token_hash = '${tokenHash}' AND status = 'locked'
         RETURNING id, user_id, feature`
      )
    );

    if (redeemed.length > 0) {
      const r = redeemed[0] as { id: number; user_id: number; feature: string };
      await logAppAction(db, {
        action: 'confirm',
        success: true,
        appId,
        ip,
        codeId: r.id,
        userId: r.user_id,
        detail: `feature=${r.feature || 'default'}`,
      });
      return NextResponse.json({
        success: true,
        code: 'OK',
        redeemed: true,
        message: '激活码已核销',
      });
    }

    // 未发生核销：判断幂等/失败原因
    const current = toRows(
      await db.execute(
        `SELECT id, user_id, status FROM activation_codes
         WHERE operation_token_hash = '${tokenHash}' LIMIT 1`
      )
    );
    const cur = current[0] as { id: number; user_id: number; status: string } | undefined;

    if (cur && cur.status === 'redeemed') {
      // 幂等：重复 confirm（App 网络重试）
      await logAppAction(db, {
        action: 'confirm',
        success: true,
        appId,
        ip,
        codeId: cur.id,
        detail: 'idempotent retry',
      });
      return NextResponse.json({
        success: true,
        code: 'OK',
        redeemed: true,
        idempotent: true,
        message: '激活码已核销',
      });
    }

    if (cur && cur.status === 'active') {
      await logAppAction(db, { action: 'confirm', success: false, appId, ip, codeId: cur.id, detail: 'already released' });
      return fail('ALREADY_RELEASED', '本次操作已回滚，激活码已恢复可用，请重新验证');
    }

    await logAppAction(db, { action: 'confirm', success: false, appId, ip, detail: 'token not found' });
    return fail('INVALID_TOKEN', 'operation_token 无效或已失效');
  } catch (error) {
    console.error('[app-activation] confirm 失败:', error);
    return fail('INTERNAL_ERROR', '服务器内部错误', 500);
  }
}
