export const dynamic = 'force-dynamic';

/**
 * 管理后台 - 签到激活码管理 API
 *
 * GET    /api/admin/activation-codes
 *   查询参数：page / pageSize / status / source / feature / batchId / q
 *   返回：统计摘要 + 激活码列表（生成者 / 领取账号 / 使用状态全链路追踪）
 *
 * POST   /api/admin/activation-codes
 *   手动批量生成签到激活码：{ quantity, feature?, note? }
 *   码进入待领取池（user_id=NULL），用户签到时自动分配
 *
 * PATCH  /api/admin/activation-codes
 *   单码操作：{ id, action: 'revoke' | 'restore' }
 *
 * 鉴权：ADMIN_EMAILS 白名单（requireAdmin）
 */

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { toRows } from '@/lib/db/rows';
import { requireAdmin, Validator } from '@/lib/security';
import { ensureActivationTables } from '@/app/api/lib/ensure-activation-tables';
import {
  generateActivationCode,
  hmacActivationCode,
  sanitizeFeature,
  normalizeActivationCode,
} from '@/lib/activation/core';

type AppDatabase = Awaited<ReturnType<typeof getDb>>;

const ALLOWED_STATUS = ['all', 'pool', 'active', 'locked', 'redeemed', 'revoked'];
const ALLOWED_SOURCE = ['all', 'checkin', 'admin_batch'];

/** 转义 LIKE 通配符 */
function escapeLike(value: string): string {
  return value.replace(/[%_\\]/g, '\\$&');
}

// ==================== 列表/统计/导出 ====================
export async function GET(request: NextRequest) {
  try {
    const db = await getDb();
    const auth = await requireAdmin(db, request.headers.get('authorization'));
    if (auth.error || !auth.user) {
      return NextResponse.json({ error: auth.error || '需要管理员权限' }, { status: 403 });
    }
    await ensureActivationTables();

    const { searchParams } = new URL(request.url);

    // ---- 筛选参数解析与校验 ----
    const status = searchParams.get('status') || 'all';
    const source = searchParams.get('source') || 'all';
    const featureRaw = searchParams.get('feature') || '';
    const feature = featureRaw ? sanitizeFeature(featureRaw) : '';
    const batchIdRaw = searchParams.get('batchId') || '';
    const batchId = batchIdRaw ? parseInt(batchIdRaw, 10) : 0;
    const q = (searchParams.get('q') || '').trim().slice(0, 64);

    if (!ALLOWED_STATUS.includes(status)) {
      return NextResponse.json({ error: '无效的状态筛选' }, { status: 400 });
    }
    if (!ALLOWED_SOURCE.includes(source)) {
      return NextResponse.json({ error: '无效的来源筛选' }, { status: 400 });
    }
    if (featureRaw && feature === null) {
      return NextResponse.json({ error: '无效的功能标识' }, { status: 400 });
    }
    if (batchIdRaw && (!Number.isFinite(batchId) || batchId <= 0)) {
      return NextResponse.json({ error: '无效的批次ID' }, { status: 400 });
    }

    // ---- WHERE 组装（所有输入均已校验/转义）----
    const conditions: string[] = [];

    if (status === 'pool') {
      // 待领取：管理员批量生成、尚未分配给任何账号
      conditions.push(`a.user_id IS NULL AND a.status = 'active' AND a.source = 'admin_batch'`);
    } else if (status === 'active') {
      conditions.push(`a.status = 'active' AND a.user_id IS NOT NULL`);
    } else if (status !== 'all') {
      conditions.push(`a.status = '${status}'`);
    }

    if (source !== 'all') {
      conditions.push(`a.source = '${source}'`);
    }
    if (feature) {
      conditions.push(`a.feature = '${feature}'`);
    }
    if (batchId > 0) {
      conditions.push(`a.batch_id = ${batchId}`);
    }

    // 关键词：激活码片段 / 领取账号用户名或邮箱 / 生成管理员 / 批次备注
    if (q) {
      const normalizedCode = normalizeActivationCode(q);
      const codeRaw = q.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 20);
      const kwSafe = Validator.escapeString(q);
      const kwLike = escapeLike(kwSafe);
      const codeLike = escapeLike(codeRaw);
      const codeCond = normalizedCode
        ? `a.code = '${normalizedCode}'`
        : `a.code LIKE '%${codeLike}%'`;
      conditions.push(
        `(${codeCond}
          OR u.username LIKE '%${kwLike}%' ESCAPE '\\'
          OR u.email LIKE '%${kwLike}%' ESCAPE '\\'
          OR g.username LIKE '%${kwLike}%' ESCAPE '\\'
          OR g.email LIKE '%${kwLike}%' ESCAPE '\\'
          OR b.note LIKE '%${kwLike}%' ESCAPE '\\')`
      );
    }

    const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    // ---- 统计摘要（不受筛选影响，全量口径）----
    const statRows = toRows(
      await db.execute(`
        SELECT
          COUNT(*) AS total,
          COUNT(*) FILTER (WHERE user_id IS NULL AND status = 'active' AND source = 'admin_batch') AS pool,
          COUNT(*) FILTER (WHERE user_id IS NOT NULL AND status = 'active') AS unused,
          COUNT(*) FILTER (WHERE status = 'locked' AND lock_expires_at > NOW()) AS locked,
          COUNT(*) FILTER (WHERE status = 'redeemed') AS redeemed,
          COUNT(*) FILTER (WHERE status = 'revoked') AS revoked
        FROM activation_codes`
      )
    );
    const stats = statRows[0] || {};

    // ---- 分页列表 ----
    const page = Math.max(1, Validator.parsePositiveInt(searchParams.get('page'), 1));
    const pageSize = Math.min(
      100,
      Math.max(1, Validator.parsePositiveInt(searchParams.get('pageSize'), 20))
    );
    const offset = (page - 1) * pageSize;

    const countRows = toRows(
      await db.execute(`
        SELECT COUNT(*) AS total
        FROM activation_codes a
        LEFT JOIN users u ON u.id = a.user_id
        LEFT JOIN users g ON g.id = a.generated_by
        LEFT JOIN activation_code_batches b ON b.id = a.batch_id
        ${whereSql}`
      )
    );
    const total = parseInt(String(countRows[0]?.total || '0'), 10);

    const listRows = toRows(
      await db.execute(`
        SELECT a.id, a.code, a.feature, a.status, a.source, a.batch_id, a.redeem_count,
               a.user_id AS holder_id,
               TO_CHAR(a.checkin_date, 'YYYY-MM-DD') AS checkin_date,
               TO_CHAR(a.created_at, 'YYYY-MM-DD HH24:MI') AS created_at,
               TO_CHAR(a.redeemed_at, 'YYYY-MM-DD HH24:MI') AS redeemed_at,
               CASE WHEN a.status = 'locked' AND a.lock_expires_at > NOW()
                    THEN CAST(EXTRACT(EPOCH FROM (a.lock_expires_at - NOW())) * 1000 AS BIGINT)
                    ELSE 0 END AS lock_remaining_ms,
               u.username AS holder_name, u.email AS holder_email,
               g.username AS generator_name, g.email AS generator_email,
               b.note AS batch_note
        FROM activation_codes a
        LEFT JOIN users u ON u.id = a.user_id
        LEFT JOIN users g ON g.id = a.generated_by
        LEFT JOIN activation_code_batches b ON b.id = a.batch_id
        ${whereSql}
        ORDER BY a.id DESC
        LIMIT ${pageSize} OFFSET ${offset}`
      )
    );

    return NextResponse.json({
      success: true,
      data: {
        stats,
        codes: listRows,
        pagination: {
          page,
          pageSize,
          total,
          totalPages: Math.max(1, Math.ceil(total / pageSize)),
        },
      },
    });
  } catch (error) {
    console.error('[admin/activation-codes] 查询失败:', error);
    return NextResponse.json({ error: '查询激活码失败' }, { status: 500 });
  }
}

// ==================== 批量生成 ====================
export async function POST(request: NextRequest) {
  try {
    const db = await getDb();
    const auth = await requireAdmin(db, request.headers.get('authorization'));
    if (auth.error || !auth.user) {
      return NextResponse.json({ error: auth.error || '需要管理员权限' }, { status: 403 });
    }
    await ensureActivationTables();

    const adminId = auth.user.id;
    const body = await request.json().catch(() => ({}));

    const quantity = parseInt(String(body?.quantity ?? ''), 10);
    if (!Number.isFinite(quantity) || quantity < 1 || quantity > 500) {
      return NextResponse.json({ error: '生成数量需在 1 ~ 500 之间' }, { status: 400 });
    }

    const feature = sanitizeFeature(body?.feature) || 'default';
    const noteRaw = typeof body?.note === 'string' ? body.note.trim().slice(0, 200) : '';
    const noteSafe = Validator.escapeString(noteRaw);

    // 1. 创建批次记录（追溯"哪个管理员在何时生成了这批码"）
    const batchRows = toRows<{ id: number }>(
      await db.execute(
        `INSERT INTO activation_code_batches (admin_id, feature, quantity, note)
         VALUES (${adminId}, '${feature}', ${quantity}, '${noteSafe}')
         RETURNING id`
      )
    );
    const batchId = batchRows[0].id;

    // 2. 批量生成激活码（入池待领取；碰撞整批重试，概率约 31^-15 可忽略）
    let inserted: { id: number; code: string }[] = [];
    for (let attempt = 0; attempt < 3 && inserted.length === 0; attempt++) {
      const valueRows: string[] = [];
      for (let i = 0; i < quantity; i++) {
        const candidate = generateActivationCode();
        const hash = hmacActivationCode(candidate);
        valueRows.push(
          `(NULL, '${candidate}', '${hash}', '${feature}', CURRENT_DATE, ${adminId}, ${batchId}, 'admin_batch')`
        );
      }
      try {
        inserted = toRows<{ id: number; code: string }>(
          await db.execute(
            `INSERT INTO activation_codes
               (user_id, code, code_hash, feature, checkin_date, generated_by, batch_id, source)
             VALUES ${valueRows.join(',')}
             RETURNING id, code`
          )
        );
      } catch {
        // 极小概率码碰撞，整批重试
      }
    }

    if (inserted.length === 0) {
      // 批次作废，避免留下空批次
      await db.execute(`DELETE FROM activation_code_batches WHERE id = ${batchId}`);
      return NextResponse.json({ error: '激活码生成失败，请重试' }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      message: `成功生成 ${inserted.length} 个激活码，已进入待领取池`,
      data: {
        batchId,
        quantity: inserted.length,
        codes: inserted.map((r) => r.code),
      },
    });
  } catch (error) {
    console.error('[admin/activation-codes] 批量生成失败:', error);
    return NextResponse.json({ error: '批量生成失败' }, { status: 500 });
  }
}

// ==================== 单码操作（作废/恢复）====================
export async function PATCH(request: NextRequest) {
  try {
    const db = await getDb();
    const auth = await requireAdmin(db, request.headers.get('authorization'));
    if (auth.error || !auth.user) {
      return NextResponse.json({ error: auth.error || '需要管理员权限' }, { status: 403 });
    }
    await ensureActivationTables();

    const body = await request.json().catch(() => ({}));
    const id = parseInt(String(body?.id ?? ''), 10);
    const action = String(body?.action || '');

    if (!Number.isFinite(id) || id <= 0) {
      return NextResponse.json({ error: '无效的激活码ID' }, { status: 400 });
    }

    if (action === 'revoke') {
      // 仅"未使用"（active）可作废；已使用（redeemed）不可逆，锁定中需等待自动释放
      const rows = toRows(
        await db.execute(
          `UPDATE activation_codes SET status = 'revoked'
           WHERE id = ${id} AND status = 'active'
           RETURNING id, code`
        )
      );
      if (rows.length === 0) {
        return NextResponse.json(
          { error: '作废失败：仅未使用（未被领取或已领取未使用）的激活码可以作废' },
          { status: 400 }
        );
      }
      return NextResponse.json({ success: true, message: '激活码已作废' });
    }

    if (action === 'restore') {
      const rows = toRows(
        await db.execute(
          `UPDATE activation_codes SET status = 'active'
           WHERE id = ${id} AND status = 'revoked'
           RETURNING id, code`
        )
      );
      if (rows.length === 0) {
        return NextResponse.json({ error: '恢复失败：仅已作废的激活码可以恢复' }, { status: 400 });
      }
      return NextResponse.json({ success: true, message: '激活码已恢复为未使用' });
    }

    return NextResponse.json({ error: '不支持的操作' }, { status: 400 });
  } catch (error) {
    console.error('[admin/activation-codes] 操作失败:', error);
    return NextResponse.json({ error: '操作失败' }, { status: 500 });
  }
}
