export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { ensureAllTables } from '@/app/api/lib/ensure-tables';
import { authenticateUser, Validator } from '@/lib/security';
import { FORMAT_NAMES } from '@/lib/tournament/engine';

/**
 * GET - 验证报名链接并获取赛事信息
 * POST - 提交报名
 */
export async function GET(request: NextRequest) {
  try {
    await ensureAllTables();
    const db = await getDb();

    const token = request.nextUrl.searchParams.get('t');
    if (!token || !/^[a-zA-Z0-9_-]+$/.test(token)) {
      return NextResponse.json({ error: '无效的报名链接' }, { status: 400 });
    }

    // 查找赛事
    const result = await db.execute(`
      SELECT t.*, g.display_name as game_name, g.icon as game_icon, g.name as game_key,
        (SELECT COUNT(*) FROM tournament_participants WHERE tournament_id = t.id AND status != 'eliminated') as participant_count
      FROM tournaments t
      JOIN tournament_games g ON t.game_id = g.id
      WHERE t.registration_url = '${token}'
        AND t.status IN ('draft', 'registration', 'upcoming')
        AND (t.team_source = 'registration' OR t.team_source = 'mixed')
    `);

    if (result.rows.length === 0) {
      return NextResponse.json({ error: '报名链接无效或赛事已关闭报名' }, { status: 404 });
    }

    const t = result.rows[0] as any;

    // 检查是否已满
    if (t.participant_count >= t.max_participants) {
      return NextResponse.json({ error: '报名已满' }, { status: 400 });
    }

    // 检查报名截止时间
    if (t.registration_deadline && new Date(t.registration_deadline) < new Date()) {
      return NextResponse.json({ error: '报名已截止' }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      tournament: {
        id: t.id,
        title: t.title,
        description: t.description,
        game_icon: t.game_icon,
        game_name: t.game_name,
        tournament_type: t.tournament_type,
        team_size_min: t.team_size_min,
        team_size_max: t.team_size_max,
        format: t.format,
        format_name: FORMAT_NAMES[t.format as keyof typeof FORMAT_NAMES] || t.format,
        prize_pool: t.prize_pool,
        rules: t.rules,
        start_time: t.start_time,
        max_participants: t.max_participants,
        participant_count: Number(t.participant_count),
      },
    });
  } catch (error) {
    console.error('验证报名链接失败:', error);
    return NextResponse.json({ error: '验证失败' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    await ensureAllTables();
    const db = await getDb();

    const auth = await authenticateUser(db, request.headers.get('authorization'));
    if (auth.error || !auth.user) {
      return NextResponse.json({ error: auth.error || '请先登录' }, { status: 401 });
    }

    const body = await request.json();
    const { token, team_name, game_account_id, members } = body;

    if (!token || !/^[a-zA-Z0-9_-]+$/.test(token)) {
      return NextResponse.json({ error: '无效的报名链接' }, { status: 400 });
    }
    if (!game_account_id || typeof game_account_id !== 'string' || game_account_id.trim().length === 0) {
      return NextResponse.json({ error: '请填写游戏账号ID' }, { status: 400 });
    }

    // 查找赛事
    const result = await db.execute(`
      SELECT t.* FROM tournaments t
      WHERE t.registration_url = '${token}'
        AND t.status IN ('draft', 'registration', 'upcoming')
        AND (t.team_source = 'registration' OR t.team_source = 'mixed')
    `);

    if (result.rows.length === 0) {
      return NextResponse.json({ error: '报名链接无效或赛事已关闭' }, { status: 404 });
    }

    const t = result.rows[0] as any;
    const tournamentId = t.id;

    // 检查是否已满
    const countResult = await db.execute(
      `SELECT COUNT(*) as cnt FROM tournament_participants WHERE tournament_id = ${tournamentId} AND status != 'eliminated'`
    );
    const currentCount = Number(countResult.rows[0]?.cnt || 0);
    if (currentCount >= t.max_participants) {
      return NextResponse.json({ error: '报名已满' }, { status: 400 });
    }

    // 检查是否重复报名
    const existing = await db.execute(
      `SELECT id FROM tournament_participants WHERE tournament_id = ${tournamentId} AND user_id = ${auth.user.id}`
    );
    if (existing.rows.length > 0) {
      return NextResponse.json({ error: '你已经报名过了' }, { status: 400 });
    }

    // 检查报名截止
    if (t.registration_deadline && new Date(t.registration_deadline) < new Date()) {
      return NextResponse.json({ error: '报名已截止' }, { status: 400 });
    }

    const safeGameAccountId = game_account_id.replace(/['";\\]/g, '').trim();
    const safeTeamName = team_name ? team_name.replace(/['";\\]/g, '').trim() : '';

    if (t.tournament_type === 'team') {
      // 团队赛报名
      if (!safeTeamName) {
        return NextResponse.json({ error: '请填写队伍名称' }, { status: 400 });
      }

      const teamMembers = Array.isArray(members) ? members.filter((m: any) => m.nickname && m.nickname.trim()) : [];
      const minSize = t.team_size_min || 2;
      const maxSize = t.team_size_max || 5;

      if (teamMembers.length < minSize) {
        return NextResponse.json({ error: `至少需要 ${minSize} 名队员` }, { status: 400 });
      }
      if (teamMembers.length > maxSize) {
        return NextResponse.json({ error: `最多 ${maxSize} 名队员` }, { status: 400 });
      }

      // 创建队长记录
      await db.execute(`
        INSERT INTO tournament_participants (tournament_id, user_id, team_name, team_logo, game_account_id, is_captain, status)
        VALUES (${tournamentId}, ${auth.user.id}, '${safeTeamName}', '', '${safeGameAccountId}', TRUE, 'pending')
      `);

      // 创建队员记录（如果有其他队员）
      for (const member of teamMembers) {
        const memberName = member.nickname.replace(/['";\\]/g, '').trim();
        const memberGameId = member.game_id ? member.game_id.replace(/['";\\]/g, '').trim() : '';
        if (memberName && memberName !== auth.user.id.toString()) {
          // 尝试查找用户
          const userResult = await db.execute(
            `SELECT id FROM users WHERE nickname = '${memberName}' OR email = '${memberName}' LIMIT 1`
          );
          if (userResult.rows.length > 0) {
            const memberId = userResult.rows[0].id;
            // 检查是否已报名
            const memberExisting = await db.execute(
              `SELECT id FROM tournament_participants WHERE tournament_id = ${tournamentId} AND user_id = ${memberId}`
            );
            if (memberExisting.rows.length === 0) {
              await db.execute(`
                INSERT INTO tournament_participants (tournament_id, user_id, team_name, game_account_id, is_captain, status)
                VALUES (${tournamentId}, ${memberId}, '${safeTeamName}', '${memberGameId}', FALSE, 'pending')
              `);
            }
          }
        }
      }
    } else {
      // 单人赛报名
      await db.execute(`
        INSERT INTO tournament_participants (tournament_id, user_id, game_account_id, status)
        VALUES (${tournamentId}, ${auth.user.id}, '${safeGameAccountId}', 'pending')
      `);
    }

    return NextResponse.json({
      success: true,
      message: '报名成功，请等待管理员确认',
    });
  } catch (error) {
    console.error('报名失败:', error);
    return NextResponse.json({ error: '报名失败' }, { status: 500 });
  }
}
