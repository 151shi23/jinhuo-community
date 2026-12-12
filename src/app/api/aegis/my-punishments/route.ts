import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { toRows } from '@/lib/db/rows';
import { getFeatureName, isValidFeatureKey } from '@/lib/aegis/feature-registry';

export const dynamic = 'force-dynamic';

interface PunishRow {
  id: number | string;
  punishment_type: string;
  feature_key: string;
  reason: string;
  source: string;
  status: string;
  started_at: string;
  expires_at: string | null;
  created_at: string;
  remaining_ms: string | number | null;
  expires_ms: string | number | null;
  started_ms: string | number | null;
  created_ms: string | number | null;
}

function num(v: string | number | null | undefined): number | null {
  if (v === null || v === undefined) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function formatRemaining(remainingMs: number | null, expiresMs: number | null): string {
  if (expiresMs === null) return '永久';
  if (remainingMs === null) return '已结束';
  if (remainingMs <= 0) return '已结束';
  const mins = Math.floor(remainingMs / 60000);
  if (mins < 1) return '即将结束';
  if (mins < 60) return `剩 ${mins} 分钟`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `剩 ${hours} 小时 ${mins % 60} 分`;
  return `剩 ${Math.floor(hours / 24)} 天 ${hours % 24} 小时`;
}

function toClient(row: PunishRow) {
  const feature = row.feature_key || '*';
  const remainingMs = num(row.remaining_ms);
  const expiresMs = num(row.expires_ms);
  const startedMs = num(row.started_ms);
  const createdMs = num(row.created_ms);
  const isPermanent = expiresMs === null;
  const active = row.status === 'active' && (remainingMs === null || remainingMs > 0);
  return {
    id: row.id,
    type: row.punishment_type,
    typeText: row.punishment_type === 'ban' ? '封禁账号' : row.punishment_type === 'warn' ? '警告' : '限制功能',
    source: row.source === 'auto' ? '自动判罚' : '管理员',
    reason: row.reason,
    features: [feature],
    featureNames: [feature === '*' ? '全功能限制' : isValidFeatureKey(feature) ? getFeatureName(feature) : feature],
    startsAt: startedMs !== null ? new Date(startedMs).toISOString() : row.started_at,
    expiresAt: expiresMs !== null ? new Date(expiresMs).toISOString() : null,
    isPermanent,
    remainingText: active ? formatRemaining(remainingMs, expiresMs) : '已结束',
    expiresAtText: expiresMs !== null ? new Date(expiresMs).toISOString().slice(0, 16).replace('T', ' ') : '',
    createdAt: createdMs !== null ? new Date(createdMs).toISOString() : row.created_at,
    statusText: active ? '生效中' : row.status === 'revoked' ? '已解除' : '已结束',
  };
}

export async function GET(request: NextRequest) {
  try {
    const authHeader = request.headers.get('authorization');
    const cookieUser = request.cookies.get('user')?.value;
    let userId: number | null = null;

    if (authHeader?.startsWith('Bearer ')) {
      try {
        const { JWT } = await import('@/lib/security');
        const payload = await JWT.verify(authHeader.slice(7));
        const uid = payload?.userId;
        userId = typeof uid === 'number' ? uid : parseInt(String(uid));
      } catch {
        userId = null;
      }
    }
    if (!userId && cookieUser) {
      try {
        const parsed = JSON.parse(decodeURIComponent(cookieUser));
        userId = parseInt(parsed.id);
      } catch {
        userId = null;
      }
    }

    if (!userId || !Number.isFinite(userId) || userId <= 0) {
      return NextResponse.json({ success: true, isLoggedIn: false, active: [], history: [] });
    }

    await ensureTables();

    const db = await getDb();
    const safeUserId = parseInt(String(userId));
    const result = await db.execute(`
      SELECT id, punishment_type, feature_key, reason, source, status, started_at, expires_at, created_at,
             EXTRACT(EPOCH FROM (expires_at - NOW())) * 1000 AS remaining_ms,
             EXTRACT(EPOCH FROM expires_at AT TIME ZONE 'Asia/Shanghai') * 1000 AS expires_ms,
             EXTRACT(EPOCH FROM started_at AT TIME ZONE 'Asia/Shanghai') * 1000 AS started_ms,
             EXTRACT(EPOCH FROM created_at AT TIME ZONE 'Asia/Shanghai') * 1000 AS created_ms
      FROM aegis_punishments
      WHERE user_id = ${safeUserId} AND status IN ('active','expired','revoked')
      ORDER BY created_at DESC
      LIMIT 50
    `);
    const rows = toRows<PunishRow>(result);

    const active = [];
    const history = [];
    for (const row of rows) {
      const client = toClient(row);
      if (client.statusText === '生效中') {
        active.push(client);
      } else {
        history.push(client);
      }
    }

    return NextResponse.json({ success: true, isLoggedIn: true, active, history });
  } catch (error) {
    console.error('[AEGIS] 获取处罚状态失败:', error);
    return NextResponse.json({ error: '获取处罚状态失败' }, { status: 500 });
  }
}

let ensurePromise: Promise<void> | null = null;
async function ensureTables(): Promise<void> {
  if (!ensurePromise) {
    ensurePromise = import('@/lib/aegis/tables').then((m) => m.ensureAegisTablesV2()).then(() => undefined);
  }
  try {
    await ensurePromise;
  } catch {
    ensurePromise = null;
  }
}
