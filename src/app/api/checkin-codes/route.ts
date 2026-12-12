export const dynamic = 'force-dynamic';

/**
 * 签到激活码 - 用户端 API
 *
 * GET  /api/checkin-codes
 *   返回：今日签到状态、连续/累计天数、我的激活码列表（明文，仅本人可见）
 *
 * POST /api/checkin-codes
 *   每日签到：生成当日激活码（UNIQUE 约束保证一天一码，每码随机不同）
 */

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { toRows } from '@/lib/db/rows';
import { authenticateUser } from '@/lib/security';
import { ensureActivationTables } from '@/app/api/lib/ensure-activation-tables';
import {
  generateActivationCode,
  hmacActivationCode,
  checkUserRateLimit,
} from '@/lib/activation/core';

/** 日期字符串 -1 天（UTC 中午锚点，避免时区偏移） */
function prevDay(dateStr: string): string {
  const d = new Date(`${dateStr}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

function unauthorized(message: string) {
  return NextResponse.json({ error: message }, { status: 401 });
}

// ==================== GET: 状态 + 我的激活码 ====================
export async function GET(request: NextRequest) {
  try {
    await ensureActivationTables();
    const db = await getDb();

    const auth = await authenticateUser(db, request.headers.get('authorization'));
    if (!auth.user) return unauthorized(auth.error || '未登录');
    const uid = auth.user.id;

    if (!checkUserRateLimit(uid, 'list', 60)) {
      return NextResponse.json({ error: '请求过于频繁' }, { status: 429 });
    }

    // 今日是否已签
    const todayRows = toRows(
      await db.execute(
        `SELECT TO_CHAR(CURRENT_DATE, 'YYYY-MM-DD') AS today,
                (SELECT COUNT(*) FROM activation_checkins c WHERE c.user_id = ${uid} AND c.checkin_date = CURRENT_DATE) AS checked
         `
      )
    );
    const today: string = todayRows[0]?.today || '';
    const hasCheckedInToday = parseInt(String(todayRows[0]?.checked || '0'), 10) > 0;

    // 最近签到日期（用于连续天数计算）
    const dateRows = toRows(
      await db.execute(
        `SELECT TO_CHAR(checkin_date, 'YYYY-MM-DD') AS d
         FROM activation_checkins WHERE user_id = ${uid}
         ORDER BY checkin_date DESC LIMIT 120`
      )
    );
    const dateSet = new Set<string>(dateRows.map((r) => String(r.d)));
    let streakDays = 0;
    let cursor = dateSet.has(today) ? today : prevDay(today);
    while (dateSet.has(cursor)) {
      streakDays += 1;
      cursor = prevDay(cursor);
    }

    // 累计天数
    const totalRows = toRows(
      await db.execute(
        `SELECT COUNT(*) AS total FROM activation_checkins WHERE user_id = ${uid}`
      )
    );
    const totalDays = parseInt(String(totalRows[0]?.total || '0'), 10);

    // 激活码列表（明文仅返回给本人）
    const codeRows = toRows(
      await db.execute(
        `SELECT id, code, feature, status,
                TO_CHAR(checkin_date, 'YYYY-MM-DD') AS checkin_date,
                TO_CHAR(created_at, 'YYYY-MM-DD HH24:MI') AS created_at,
                TO_CHAR(redeemed_at, 'YYYY-MM-DD HH24:MI') AS redeemed_at,
                CASE WHEN status = 'locked' AND lock_expires_at > NOW()
                     THEN CAST(EXTRACT(EPOCH FROM (lock_expires_at - NOW())) * 1000 AS BIGINT)
                     ELSE 0 END AS lock_remaining_ms
         FROM activation_codes
         WHERE user_id = ${uid}
         ORDER BY id DESC
         LIMIT 90`
      )
    );

    return NextResponse.json({
      success: true,
      hasCheckedInToday,
      today: today,
      streakDays,
      totalDays,
      codes: codeRows,
    });
  } catch (error) {
    console.error('[checkin-codes] 查询失败:', error);
    return NextResponse.json({ error: '查询签到状态失败' }, { status: 500 });
  }
}

// ==================== POST: 每日签到并生成激活码 ====================
export async function POST(request: NextRequest) {
  try {
    await ensureActivationTables();
    const db = await getDb();

    const auth = await authenticateUser(db, request.headers.get('authorization'));
    if (!auth.user) return unauthorized(auth.error || '未登录');
    const uid = auth.user.id;

    if (!checkUserRateLimit(uid, 'checkin', 5)) {
      return NextResponse.json({ error: '操作过于频繁，请稍后再试' }, { status: 429 });
    }

    // 一天一码闸门：UNIQUE(user_id, checkin_date)
    const inserted = toRows(
      await db.execute(
        `INSERT INTO activation_checkins (user_id, checkin_date)
         VALUES (${uid}, CURRENT_DATE)
         ON CONFLICT (user_id, checkin_date) DO NOTHING
         RETURNING id`
      )
    );

    if (inserted.length === 0) {
      // 今日已签到：返回已有码
      const existing = toRows(
        await db.execute(
          `SELECT c.id, c.code, c.feature, c.status,
                  TO_CHAR(c.checkin_date, 'YYYY-MM-DD') AS checkin_date,
                  TO_CHAR(c.created_at, 'YYYY-MM-DD HH24:MI') AS created_at
           FROM activation_codes c
           JOIN activation_checkins k ON k.code_id = c.id
           WHERE k.user_id = ${uid} AND k.checkin_date = CURRENT_DATE
           LIMIT 1`
        )
      );
      return NextResponse.json({
        success: true,
        alreadyCheckedIn: true,
        message: '今日已签到，激活码今日已发放',
        code: existing[0] || null,
      });
    }

    // 优先从管理员批量生成的码池中分配一个未领取的激活码
    // （FOR UPDATE SKIP LOCKED：并发签到不会分配到同一个码）
    const assigned = toRows<{ id: number; code: string; status: string; feature: string }>(
      await db.execute(
        `UPDATE activation_codes SET user_id = ${uid}
         WHERE id = (
           SELECT id FROM activation_codes
           WHERE user_id IS NULL AND status = 'active' AND source = 'admin_batch'
           ORDER BY id ASC
           LIMIT 1
           FOR UPDATE SKIP LOCKED
         )
         RETURNING id, code, status, feature`
      )
    );

    let created: { id: number; code: string; status: string; feature: string } | null =
      assigned[0] || null;

    // 码池为空：回退为实时生成新激活码（UNIQUE 冲突自动重试，概率约 31^-15 可忽略）
    for (let attempt = 0; attempt < 3 && !created; attempt++) {
      const candidate = generateActivationCode();
      const hash = hmacActivationCode(candidate);
      try {
        const rows = toRows<{ id: number; code: string; status: string; feature: string }>(
          await db.execute(
            `INSERT INTO activation_codes (user_id, code, code_hash, checkin_date)
             VALUES (${uid}, '${candidate}', '${hash}', CURRENT_DATE)
             RETURNING id, code, status, feature`
          )
        );
        if (rows.length > 0) {
          created = rows[0];
          break;
        }
      } catch {
        // 极小概率码碰撞，重试
      }
    }

    if (!created) {
      return NextResponse.json({ error: '激活码生成失败，请重试' }, { status: 500 });
    }

    // 回填签到记录
    await db.execute(
      `UPDATE activation_checkins SET code_id = ${created.id} WHERE id = ${inserted[0].id}`
    );

    // 重新计算连续天数
    const dateRows = toRows(
      await db.execute(
        `SELECT TO_CHAR(checkin_date, 'YYYY-MM-DD') AS d
         FROM activation_checkins WHERE user_id = ${uid}
         ORDER BY checkin_date DESC LIMIT 120`
      )
    );
    const todayRows = toRows(
      await db.execute(`SELECT TO_CHAR(CURRENT_DATE, 'YYYY-MM-DD') AS today`)
    );
    const today: string = todayRows[0]?.today || '';
    const dateSet = new Set<string>(dateRows.map((r) => String(r.d)));
    let streakDays = 0;
    let cursor = today;
    while (dateSet.has(cursor)) {
      streakDays += 1;
      cursor = prevDay(cursor);
    }

    return NextResponse.json({
      success: true,
      alreadyCheckedIn: false,
      message: '签到成功，激活码已发放',
      streakDays,
      code: {
        id: created.id,
        code: created.code,
        status: created.status,
        feature: created.feature,
      },
    });
  } catch (error) {
    console.error('[checkin-codes] 签到失败:', error);
    return NextResponse.json({ error: '签到失败' }, { status: 500 });
  }
}
