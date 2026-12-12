export const dynamic = 'force-dynamic';

/**
 * 安卓 App 端 - 回滚释放（两阶段核销：第二阶段·失败路径）
 *
 * POST /api/app/activation/release
 * Body: { "operation_token": "verify 返回的一次性令牌", "reason": "可选失败原因" }
 *
 * App 功能执行失败/出错时调用，激活码恢复为可用状态（不扣除）。
 * 兜底：若 App 崩溃未调用 release，锁定 10 分钟后 verify 会自动恢复可用。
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

    if (!checkAppRateLimit(request, appId, 'release', 60, 300)) {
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

    const reason = typeof body.reason === 'string' ? body.reason.replace(/'/g, "''").slice(0, 200) : '';

    // 原子回滚：仅 locked + token 匹配时可释放
    const released = toRows(
      await db.execute(
        `UPDATE activation_codes
         SET status = 'active', locked_at = NULL, lock_expires_at = NULL,
             operation_token_hash = NULL, operation_id = NULL,
             released_count = released_count + 1
         WHERE operation_token_hash = '${hmacOperationToken(body.operation_token)}' AND status = 'locked'
         RETURNING id, user_id`
      )
    );

    if (released.length > 0) {
      const r = released[0] as { id: number; user_id: number };
      await logAppAction(db, {
        action: 'release',
        success: true,
        appId,
        ip,
        codeId: r.id,
        userId: r.user_id,
        detail: reason,
      });
      return NextResponse.json({
        success: true,
        code: 'OK',
        released: true,
        message: '激活码已恢复可用（本次未核销）',
      });
    }

    await logAppAction(db, {
      action: 'release',
      success: false,
      appId,
      ip,
      detail: 'no locked operation matched',
    });
    return fail('NOT_LOCKED', '没有匹配的锁定操作（可能已核销、已回滚或令牌失效）');
  } catch (error) {
    console.error('[app-activation] release 失败:', error);
    return fail('INTERNAL_ERROR', '服务器内部错误', 500);
  }
}
