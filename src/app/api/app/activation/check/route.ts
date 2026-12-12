export const dynamic = 'force-dynamic';

/**
 * 安卓 App 端 - 激活码只读校验（不改变任何状态）
 *
 * POST /api/app/activation/check
 * Body: { "code": "ABCDE-FGHJK-LMNPQ" }
 *
 * 用于 App 在不锁定激活码的前提下，先确认激活码是否有效/是否已核销。
 */

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { toRows } from '@/lib/db/rows';
import { ensureActivationTables } from '@/app/api/lib/ensure-activation-tables';
import {
  verifyAppSignature,
  checkAppRateLimit,
  getRequestIp,
  normalizeActivationCode,
  hmacActivationCode,
  logAppAction,
} from '@/lib/activation/core';
import type { AppDatabase } from '@/lib/activation/core';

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

    if (!checkAppRateLimit(request, appId, 'check', 30, 240)) {
      return NextResponse.json(
        { success: false, code: 'RATE_LIMITED', message: '请求过于频繁' },
        { status: 429 }
      );
    }

    let body: Record<string, unknown> = {};
    if (rawBody) {
      try {
        body = JSON.parse(rawBody);
      } catch {
        body = {};
      }
    }

    const normalized = normalizeActivationCode(body.code);
    if (!normalized) {
      return NextResponse.json(
        { success: false, code: 'INVALID_FORMAT', message: '激活码格式不正确' },
        { status: 400 }
      );
    }

    const hash = hmacActivationCode(normalized);
    const rows = toRows(
      await db.execute(
        `SELECT status, feature FROM activation_codes WHERE code_hash = '${hash}' LIMIT 1`
      )
    );
    const row = rows[0] as { status: string; feature: string } | undefined;

    if (!row) {
      await logAppAction(db, {
        action: 'check',
        success: false,
        appId,
        ip,
        detail: 'code not found',
      });
      return NextResponse.json({
        success: true,
        valid: false,
        redeemable: false,
        status: 'NOT_FOUND',
        message: '激活码不存在',
      });
    }

    const redeemable = row.status === 'active';
    await logAppAction(db, {
      action: 'check',
      success: true,
      appId,
      ip,
      detail: `status=${row.status}`,
    });

    return NextResponse.json({
      success: true,
      valid: true,
      redeemable,
      status: row.status,
      feature: row.feature || 'default',
      message: redeemable
        ? '激活码有效且可使用'
        : row.status === 'redeemed'
          ? '激活码已被使用'
          : row.status === 'revoked'
            ? '激活码已被作废'
            : '激活码正在使用中，请稍后再试',
    });
  } catch (error) {
    console.error('[app-activation] check 失败:', error);
    return NextResponse.json(
      { success: false, code: 'INTERNAL_ERROR', message: '服务器内部错误' },
      { status: 500 }
    );
  }
}
