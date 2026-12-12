export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { ensureAllTables } from '@/app/api/lib/ensure-tables';
import { requireAdmin } from '@/lib/security';
import { Validator } from '@/lib/security';

/**
 * GET - 获取所有赛事列表（管理员）
 * POST - 创建新赛事
 */
export async function GET(request: NextRequest) {
  try {
    await ensureAllTables();
    const db = await getDb();

    const auth = await requireAdmin(db, request.headers.get('authorization'));
    if (auth.error || !auth.user) {
      return NextResponse.json({ error: auth.error || '未授权' }, { status: 401 });
    }

    const result = await db.execute(`
      SELECT t.*, g.display_name as game_name, g.icon as game_icon,
        (SELECT COUNT(*) FROM tournament_participants WHERE tournament_id = t.id) as participant_count,
        (SELECT COUNT(*) FROM tournament_matches WHERE tournament_id = t.id) as match_count
      FROM tournaments t
      LEFT JOIN tournament_games g ON t.game_id = g.id
      ORDER BY t.created_at DESC
    `);

    return NextResponse.json({ success: true, tournaments: result.rows });
  } catch (error) {
    console.error('获取赛事列表失败:', error);
    return NextResponse.json({ error: '获取赛事列表失败' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    await ensureAllTables();
    const db = await getDb();

    const auth = await requireAdmin(db, request.headers.get('authorization'));
    if (auth.error || !auth.user) {
      return NextResponse.json({ error: auth.error || '未授权' }, { status: 401 });
    }

    const body = await request.json();

    const {
      title, description, game_id, format, max_participants, min_participants,
      start_time, end_time, registration_deadline, rules, prize_pool,
      cover_image, is_featured, betting_enabled, auto_format,
      group_size, best_of, third_place_match,
      tournament_type, team_size_min, team_size_max, team_source,
      game_rules, bracket_mode, spectator_mode, spectator_delay_seconds,
      account_region, mvp_vote_hours, custom_badges
    } = body;

    if (!title || !Validator.sanitizeString(title)) {
      return NextResponse.json({ error: '赛事标题不能为空' }, { status: 400 });
    }
    if (!game_id || !Validator.isPositiveInteger(game_id)) {
      return NextResponse.json({ error: '请选择游戏' }, { status: 400 });
    }

    const safeTitle = Validator.sanitizeString(title);
    const safeDesc = description ? Validator.sanitizeString(description) : '';
    const safeGameId = Validator.parsePositiveInt(game_id);
    const safeFormat = format || 'single_elimination';
    const safeMax = max_participants ? Validator.parsePositiveInt(max_participants) : 0;
    const safeMin = min_participants ? Validator.parsePositiveInt(min_participants) : 2;
    const safeGroupSize = group_size ? Validator.parsePositiveInt(group_size) : 4;
    const safeBestOf = best_of ? Validator.parsePositiveInt(best_of) : 1;
    const safeRules = rules ? Validator.sanitizeString(rules) : '';
    const safePrize = prize_pool ? Validator.sanitizeString(prize_pool) : '';
    const safeCover = cover_image ? Validator.sanitizeString(cover_image) : '';
    const safeType = tournament_type === 'team' ? 'team' : 'solo';
    const safeTeamMin = team_size_min ? Validator.parsePositiveInt(team_size_min) : 1;
    const safeTeamMax = team_size_max ? Validator.parsePositiveInt(team_size_max) : 1;
    const safeSource = ['preset', 'registration', 'mixed'].includes(team_source) ? team_source : 'preset';
    const safeGameRules = game_rules ? Validator.sanitizeString(game_rules) : '';
    const safeBracket = bracket_mode === 'manual' ? 'manual' : 'auto';
    const safeSpectator = ['none', 'delayed', 'full'].includes(spectator_mode) ? spectator_mode : 'none';
    const safeSpecDelay = spectator_delay_seconds ? Validator.parsePositiveInt(spectator_delay_seconds) : 0;
    const safeRegion = account_region ? Validator.sanitizeString(account_region) : '';
    const safeMvpHours = mvp_vote_hours ? Validator.parsePositiveInt(mvp_vote_hours) : 24;
    const safeBadges = custom_badges ? Validator.sanitizeString(custom_badges) : '';

    // 生成报名链接 token
    const regToken = `reg_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;

    const startTime = start_time ? `'${start_time}'` : 'NULL';
    const endTime = end_time ? `'${end_time}'` : 'NULL';
    const regDeadline = registration_deadline ? `'${registration_deadline}'` : 'NULL';

    const result = await db.execute(`
      INSERT INTO tournaments (
        title, description, game_id, format, status, max_participants, min_participants,
        start_time, end_time, registration_deadline, rules, prize_pool, cover_image,
        is_featured, betting_enabled, auto_format, group_size, best_of, third_place_match,
        tournament_type, team_size_min, team_size_max, team_source, registration_url,
        game_rules, bracket_mode, spectator_mode, spectator_delay_seconds,
        account_region, mvp_vote_hours, custom_badges,
        created_by
      ) VALUES (
        '${safeTitle}', '${safeDesc}', ${safeGameId}, '${safeFormat}', 'draft',
        ${safeMax}, ${safeMin},
        ${startTime}, ${endTime}, ${regDeadline},
        '${safeRules}', '${safePrize}', '${safeCover}',
        ${is_featured ? 'TRUE' : 'FALSE'}, ${betting_enabled ? 'TRUE' : 'FALSE'},
        ${auto_format ? 'TRUE' : 'FALSE'}, ${safeGroupSize}, ${safeBestOf},
        ${third_place_match !== false ? 'TRUE' : 'FALSE'},
        '${safeType}', ${safeTeamMin}, ${safeTeamMax}, '${safeSource}', '${regToken}',
        '${safeGameRules}', '${safeBracket}', '${safeSpectator}', ${safeSpecDelay},
        '${safeRegion}', ${safeMvpHours}, '${safeBadges}',
        ${auth.user.id}
      ) RETURNING id
    `);

    const tournamentId = result.rows[0]?.id;

    // 如果启用押注，创建默认押注配置
    if (betting_enabled && tournamentId) {
      await db.execute(`
        INSERT INTO tournament_betting_config (tournament_id, enabled, currency_name)
        VALUES (${tournamentId}, TRUE, '火币')
        ON CONFLICT (tournament_id) DO NOTHING
      `);
    }

    return NextResponse.json({ success: true, id: tournamentId, registration_url: regToken });
  } catch (error) {
    console.error('创建赛事失败:', error);
    return NextResponse.json({ error: '创建赛事失败' }, { status: 500 });
  }
}
