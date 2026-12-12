/**
 * 管理端 - 游戏反作弊工作台
 * GET  /api/admin/games/anticheat          影子模式状态 + 标记统计 + 最近标记列表
 * PUT  /api/admin/games/anticheat          切换影子模式 { shadowMode: boolean }
 * 鉴权：ADMIN_EMAILS 白名单（requireAdmin）
 */
export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { toRows } from '@/lib/db/rows';
import { ensureGamesTables } from '../../../lib/ensure-tables';
import { requireAdmin, Validator } from '@/lib/security';
import { isShadowMode, DEFAULT_PHYSICS } from '@/lib/games/config';

export async function GET(request: NextRequest) {
  const auth = await requireAdmin(await getDb(), request.headers.get('authorization'));
  if (!auth.user) {
    return NextResponse.json({ error: auth.error || '无权限' }, { status: 401 });
  }

  try {
    await ensureGamesTables();
    const db = await getDb();
    const shadowMode = await isShadowMode();

    const physicsOverrideRows = toRows(
      await db.execute(`
        SELECT key, value, updated_at FROM game_config
        WHERE key LIKE 'game_params:%'
        ORDER BY updated_at DESC
        LIMIT 50
      `)
    );
    const physicsOverrides = physicsOverrideRows.map((r) => {
      const slug = String(r.key).replace('game_params:', '');
      const value = typeof r.value === 'string' ? safeParseDetail(r.value) : r.value || {};
      const physics = getPhysicsFromValue(value);
      return {
        slug,
        physics,
        updatedAt: r.updated_at,
      };
    });

    const flagRows = toRows(
      await db.execute(`
        SELECT f.id, f.user_id, f.rule_code, f.severity, f.action, f.detail, f.created_at,
               COALESCE(u.nickname, u.username, SPLIT_PART(u.email, '@', 1), '未知用户') AS username,
               COALESCE(g.name, '已删除游戏') AS game_name, COALESCE(g.slug, '-') AS game_slug
        FROM game_anticheat_flags f
        LEFT JOIN users u ON u.id = f.user_id
        LEFT JOIN games g ON g.id = f.game_id
        ORDER BY f.created_at DESC, f.id DESC
        LIMIT 50
      `)
    );

    const statRows = toRows(
      await db.execute(`
        SELECT
          COUNT(*)::int AS total,
          COUNT(*) FILTER (WHERE created_at >= date_trunc('day', NOW()))::int AS today,
          COUNT(*) FILTER (WHERE action = 'block')::int AS blocked,
          COUNT(*) FILTER (WHERE action = 'mark')::int AS marked
        FROM game_anticheat_flags
      `)
    );
    const stats = statRows[0] || { total: 0, today: 0, blocked: 0, marked: 0 };

    const ruleRows = toRows(
      await db.execute(`
        SELECT rule_code, COUNT(*)::int AS cnt
        FROM game_anticheat_flags
        GROUP BY rule_code
        ORDER BY cnt DESC
        LIMIT 10
      `)
    );

    return NextResponse.json({
      success: true,
      data: {
        shadowMode,
        physics: DEFAULT_PHYSICS,
        physicsOverrides,
        stats,
        byRule: ruleRows,
        flags: flagRows.map((r) => ({
          id: Number(r.id),
          userId: Number(r.user_id),
          username: String(r.username || '未知用户'),
          gameName: String(r.game_name || '已删除游戏'),
          gameSlug: String(r.game_slug || '-'),
          ruleCode: String(r.rule_code || ''),
          severity: String(r.severity || 'medium'),
          action: String(r.action || 'mark'),
          detail: typeof r.detail === 'string' ? safeParseDetail(r.detail) : r.detail || {},
          createdAt: r.created_at,
        })),
      },
    });
  } catch (error) {
    console.error('[AdminGamesAnticheat] 读取失败:', error);
    return NextResponse.json({ error: '读取反作弊数据失败' }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  const auth = await requireAdmin(await getDb(), request.headers.get('authorization'));
  if (!auth.user) {
    return NextResponse.json({ error: auth.error || '无权限' }, { status: 401 });
  }

  try {
    await ensureGamesTables();
    const db = await getDb();
    let body: { shadowMode?: unknown; physics?: unknown; physicsRemove?: unknown } = {};
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: '请求格式错误' }, { status: 400 });
    }

    // —— 物理参数覆盖：{ physics: { slug, maxScorePerSec, maxScorePerGame, maxDurationSec } } ——
    if (body.physics !== undefined) {
      const p = (typeof body.physics === 'string' ? safeParseDetail(String(body.physics)) : body.physics) as Record<string, unknown>;
      const slug = String(p?.slug || '').trim().toLowerCase();
      if (!/^[a-z0-9-]{1,50}$/.test(slug)) {
        return NextResponse.json({ error: '无效的游戏标识（仅小写字母/数字/连字符）' }, { status: 400 });
      }
      const maxScorePerSec = Number(p?.maxScorePerSec);
      const maxScorePerGame = Number(p?.maxScorePerGame);
      const maxDurationSec = Number(p?.maxDurationSec);
      if (!Number.isInteger(maxScorePerSec) || maxScorePerSec <= 0 || maxScorePerSec > 10_000_000) {
        return NextResponse.json({ error: 'maxScorePerSec 必须为 1~10000000 的整数' }, { status: 400 });
      }
      if (!Number.isInteger(maxScorePerGame) || maxScorePerGame <= 0 || maxScorePerGame > 2_000_000_000) {
        return NextResponse.json({ error: 'maxScorePerGame 必须为 1~2000000000 的整数' }, { status: 400 });
      }
      if (!Number.isInteger(maxDurationSec) || maxDurationSec <= 0 || maxDurationSec > 7 * 86400) {
        return NextResponse.json({ error: 'maxDurationSec 必须为 1~604800 的整数' }, { status: 400 });
      }
      const jsonVal = JSON.stringify({ maxScorePerSec, maxScorePerGame, maxDurationSec }).replace(/'/g, "''");
      await db.execute(`
        INSERT INTO game_config (key, value, updated_at)
        VALUES ('game_params:${Validator.sqlString(slug)}', '${jsonVal}'::jsonb, NOW())
        ON CONFLICT (key) DO UPDATE SET value = '${jsonVal}'::jsonb, updated_at = NOW()
      `);
      return NextResponse.json({
        success: true,
        data: {
          message: `游戏 ${slug} 物理参数已覆盖：${maxScorePerSec}/秒、${maxScorePerGame}/局、${maxDurationSec} 秒时长`,
          physics: { slug, maxScorePerSec, maxScorePerGame, maxDurationSec },
        },
      });
    }

    // —— 删除物理参数覆盖：{ physicsRemove: slug } ——
    if (body.physicsRemove !== undefined) {
      const slug = String(body.physicsRemove).trim().toLowerCase();
      if (!/^[a-z0-9-]{1,50}$/.test(slug)) {
        return NextResponse.json({ error: '无效的游戏标识' }, { status: 400 });
      }
      const del = await db.execute(`DELETE FROM game_config WHERE key = 'game_params:${Validator.sqlString(slug)}'`);
      const removed = Number(del?.rowCount ?? 0) > 0;
      return NextResponse.json({
        success: true,
        data: { message: removed ? `已删除 ${slug} 的物理参数覆盖，恢复平台默认值` : '该游戏没有覆盖配置', removed },
      });
    }

    if (typeof body.shadowMode !== 'boolean') {
      return NextResponse.json({ error: 'shadowMode 必须为布尔值（或提供 physics 参数）' }, { status: 400 });
    }

    const val = String(body.shadowMode);
    await db.execute(`
      INSERT INTO game_config (key, value, updated_at)
      VALUES ('shadow_mode', '${val}'::jsonb, NOW())
      ON CONFLICT (key) DO UPDATE SET value = '${val}'::jsonb, updated_at = NOW()
    `);

    return NextResponse.json({
      success: true,
      data: {
        shadowMode: body.shadowMode,
        message: body.shadowMode ? '影子模式已开启：弹性规则只标记不拒收' : '硬模式已开启：弹性规则命中即拒收',
      },
    });
  } catch (error) {
    console.error('[AdminGamesAnticheat] 切换失败:', error);
    return NextResponse.json({ error: '切换影子模式失败' }, { status: 500 });
  }
}

function safeParseDetail(raw: string): Record<string, unknown> {
  try {
    const parsed = JSON.parse(raw);
    return typeof parsed === 'object' && parsed !== null ? parsed : { raw };
  } catch {
    return { raw };
  }
}

/** 从 game_config.value 提取物理参数（缺失字段回退平台默认值） */
function getPhysicsFromValue(value: Record<string, unknown>) {
  const num = (v: unknown, fallback: number) => {
    const n = Number(v);
    return Number.isFinite(n) && n > 0 ? n : fallback;
  };
  return {
    maxScorePerSec: num(value.maxScorePerSec, DEFAULT_PHYSICS.maxScorePerSec),
    maxScorePerGame: num(value.maxScorePerGame, DEFAULT_PHYSICS.maxScorePerGame),
    maxDurationSec: num(value.maxDurationSec, DEFAULT_PHYSICS.maxDurationSec),
  };
}
