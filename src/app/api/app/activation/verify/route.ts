export const dynamic = 'force-dynamic';

/**
 * 安卓 App 端 - 激活码验证并锁定（两阶段核销：第一阶段）
 *
 * POST /api/app/activation/verify
 * Body: { "code": "ABCDE-FGHJK-LMNPQ", "operation_id": "可选业务幂等键" }
 *
 * 流程：
 * 1. 验证激活码正确性与状态
 * 2. 成功则原子锁定 10 分钟，返回一次性 operation_token
 * 3. App 执行对应功能：
 *    - 成功 → 调 /api/app/activation/confirm 核销（扣除）
 *    - 失败 → 调 /api/app/activation/release 回滚（不扣除）
 *    - App 未调用任何接口 → 锁定 10 分钟后自动恢复可用（不扣除）
 */

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { toRows } from '@/lib/db/rows';
import { ensureActivationTables } from '@/app/api/lib/ensure-activation-tables';
import {
  ACTIVATION_LOCK_MINUTES,
  verifyAppSignature,
  checkAppRateLimit,
  getRequestIp,
  isVerifyBlocked,
  recordVerifyFailure,
  clearVerifyFailures,
  normalizeActivationCode,
  hmacActivationCode,
  generateOperationToken,
  hmacOperationToken,
  sanitizeOperationId,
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

    // 0. IP 失败锁定（防爆破）
    if (isVerifyBlocked(ip)) {
      return fail('TOO_MANY_FAILURES', '失败次数过多，请 15 分钟后再试', 429);
    }

    // 1. 签名认证
    const rawBody = await request.text();
    const auth = await verifyAppSignature(db, request, rawBody);
    if (!auth.ok) {
      return NextResponse.json(
        { success: false, code: auth.code, message: auth.error },
        { status: auth.status }
      );
    }
    appId = auth.appId;

    // 2. 限流
    if (!checkAppRateLimit(request, appId, 'verify', 30, 240)) {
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

    // 3. 输入校验
    const normalized = normalizeActivationCode(body.code);
    if (!normalized) {
      recordVerifyFailure(ip);
      return fail('INVALID_FORMAT', '激活码格式不正确');
    }
    const operationId = sanitizeOperationId(body.operation_id);
    if (operationId === null) {
      return fail('INVALID_OPERATION_ID', 'operation_id 格式非法');
    }

    // 4. 查码（HMAC 哈希索引）
    const hash = hmacActivationCode(normalized);
    const rows = toRows(
      await db.execute(
        `SELECT id, user_id, status, feature,
                CASE WHEN status = 'locked' AND lock_expires_at > NOW()
                     THEN CAST(EXTRACT(EPOCH FROM (lock_expires_at - NOW())) * 1000 AS BIGINT)
                     ELSE 0 END AS lock_remaining_ms
         FROM activation_codes WHERE code_hash = '${hash}' LIMIT 1`
      )
    );
    const row = rows[0] as
      | { id: number; user_id: number; status: string; feature: string; lock_remaining_ms: string | number }
      | undefined;

    if (!row) {
      recordVerifyFailure(ip);
      await logAppAction(db, { action: 'verify_fail', success: false, appId, ip, detail: 'not found' });
      return fail('CODE_NOT_FOUND', '激活码不存在或输入有误');
    }

    // 5. 状态机
    if (row.status === 'redeemed') {
      await logAppAction(db, { action: 'verify_fail', success: false, appId, ip, codeId: row.id, detail: 'already redeemed' });
      return fail('ALREADY_REDEEMED', '激活码已被使用，无法重复使用');
    }

    if (row.status === 'revoked') {
      await logAppAction(db, { action: 'verify_fail', success: false, appId, ip, codeId: row.id, detail: 'revoked' });
      return fail('CODE_REVOKED', '激活码已被管理员作废，无法使用');
    }

    if (row.status === 'locked') {
      const remaining = parseInt(String(row.lock_remaining_ms || '0'), 10);
      if (remaining > 0) {
        await logAppAction(db, { action: 'verify_fail', success: false, appId, ip, codeId: row.id, detail: 'lock in progress' });
        return NextResponse.json({
          success: false,
          code: 'LOCK_IN_PROGRESS',
          message: '激活码正在使用中，请等待本次操作结束或超时后重试',
          lock_remaining_ms: remaining,
        });
      }
      // 锁定已过期：懒释放（App 未回滚也未确认的超时兜底）
      await db.execute(
        `UPDATE activation_codes
         SET status = 'active', locked_at = NULL, lock_expires_at = NULL,
             operation_token_hash = NULL, operation_id = NULL,
             released_count = released_count + 1
         WHERE id = ${row.id} AND status = 'locked'`
      );
    }

    // 6. 原子锁定：仅当仍是 active 时成功（并发安全）
    const token = generateOperationToken();
    const tokenHash = hmacOperationToken(token);
    const opIdSql = operationId ? `'${operationId}'` : 'NULL';
    const locked = toRows(
      await db.execute(
        `UPDATE activation_codes
         SET status = 'locked', locked_at = NOW(),
             lock_expires_at = NOW() + INTERVAL '${ACTIVATION_LOCK_MINUTES} minutes',
             operation_token_hash = '${tokenHash}',
             operation_id = ${opIdSql}
         WHERE id = ${row.id} AND status = 'active'
         RETURNING id`
      )
    );

    if (locked.length === 0) {
      // 并发竞争：另一请求刚刚锁定
      return fail('LOCK_IN_PROGRESS', '激活码正在使用中，请稍后再试');
    }

    clearVerifyFailures(ip);
    await logAppAction(db, {
      action: 'verify',
      success: true,
      appId,
      ip,
      codeId: row.id,
      userId: row.user_id,
      detail: operationId ? `op=${operationId}` : '',
    });

    return NextResponse.json({
      success: true,
      code: 'OK',
      message: '验证成功，激活码已锁定，请执行功能后确认核销',
      operation_token: token,
      lock_expires_in_ms: ACTIVATION_LOCK_MINUTES * 60 * 1000,
      feature: row.feature || 'default',
    });
  } catch (error) {
    console.error('[app-activation] verify 失败:', error);
    return fail('INTERNAL_ERROR', '服务器内部错误', 500);
  }
}
