/**
 * AEGIS v2 管理员 API 共享库
 * 统一鉴权、审计、错误处理
 */
export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { requireAdmin } from '@/lib/security/auth';
import { toRows } from '@/lib/db/rows';
import { ensureAegisTablesV2 } from '@/lib/aegis/tables';

export interface AdminContext {
  userId: number;
  email: string;
  username: string;
}

export async function ensureTables(): Promise<void> {
  await ensureAegisTablesV2();
}

/** 管理员鉴权（role=admin） */
export async function requireAegisAdmin(
  request: NextRequest
): Promise<{ ctx: AdminContext } | { response: NextResponse }> {
  const db = await getDb();
  const authHeader = request.headers.get('authorization');
  const { user, error } = await requireAdmin(db, authHeader);
  if (error || !user) {
    return {
      response: NextResponse.json({ error: error || '未授权' }, { status: 401 }),
    };
  }
  return {
    ctx: {
      userId: Number(user.id),
      email: String(user.email || ''),
      username: String(user.username || ''),
    },
  };
}

/** 写管理员审计日志 */
export async function writeAudit(
  adminId: number,
  action: string,
  targetType: string,
  targetId: string,
  detail: Record<string, unknown>
): Promise<void> {
  try {
    const db = await getDb();
    const safeAction = String(action).slice(0, 64);
    const safeType = String(targetType).slice(0, 32);
    const safeTarget = String(targetId).slice(0, 64);
    await db.execute(`
      INSERT INTO aegis_audit_logs (admin_id, action, target_type, target_value, detail)
      VALUES (${adminId}, '${safeAction}', '${safeType}', '${safeTarget}', '${JSON.stringify(detail).replace(/'/g, "''")}'::jsonb)
    `);
  } catch (err) {
    console.error('[AEGIS] 审计日志写入失败:', err);
  }
}

export function parseId(value: unknown, name: string): number | null {
  const n = parseInt(String(value));
  if (!Number.isFinite(n) || n <= 0) {
    return null;
  }
  void name;
  return n;
}

export { toRows };
