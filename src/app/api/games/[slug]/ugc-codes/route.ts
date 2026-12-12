/**
 * 寂零快跑·UGC 模组分享码社区 - /api/games/[slug]/ugc-codes
 * 玩家把游戏内生成的关卡/模组分享码（UGC1:/MOD1:）上传到社区，其他人一键导入
 * GET  ?sort=latest|hot&limit=30        → 社区列表（username 已脱敏）
 * POST {kind:'level'|'mod', name, code} → 上传分享码（每用户每游戏上限 20 个，code ≤ 80KB）
 * PATCH {id, action:'like'|'download'}   → 点赞 / 下载计数
 */
export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { toRows } from '@/lib/db/rows';
import { ensureGamesTables } from '../../../lib/ensure-tables';
import { authenticateUser, Validator, maskEmail } from '@/lib/security';
import { isValidGameSlug } from '@/lib/games/constants';

async function loadGame(db: Awaited<ReturnType<typeof getDb>>, slug: string) {
  const safeSlug = slug.replace(/'/g, "''");
  const rows = toRows(
    await db.execute(`SELECT id FROM games WHERE slug = '${safeSlug}' AND status = 'online' LIMIT 1`)
  );
  return rows[0] || null;
}

function maskName(raw: string): string {
  const s = String(raw || '');
  if (s.includes('@')) return maskEmail(s);
  return s.length > 12 ? s.slice(0, 12) + '…' : s;
}

export async function GET(request: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const { slug: rawSlug } = await params;
    const slug = (rawSlug || '').trim();
    if (!isValidGameSlug(slug)) {
      return NextResponse.json({ error: '无效的游戏地址' }, { status: 400 });
    }
    const db = await getDb();
    await ensureGamesTables();
    const game = await loadGame(db, slug);
    if (!game) return NextResponse.json({ error: '游戏不存在或未上架' }, { status: 404 });
    const gameId = Number(game.id);

    const sp = request.nextUrl.searchParams;
    const sort = sp.get('sort') === 'hot' ? 'hot' : 'latest';
    const limitRaw = parseInt(sp.get('limit') || '30', 10);
    const limit = Number.isFinite(limitRaw) && limitRaw >= 1 && limitRaw <= 50 ? limitRaw : 30;
    const orderBy = sort === 'hot' ? 'likes DESC, downloads DESC, id DESC' : 'id DESC';

    const rows = toRows(
      await db.execute(`
        SELECT id, user_id, username, kind, name, code, downloads, likes, created_at
        FROM game_ugc_codes WHERE game_id = ${gameId}
        ORDER BY ${orderBy} LIMIT ${limit}
      `)
    );
    const list = rows.map((r) => ({
      id: Number(r.id),
      kind: String(r.kind),
      name: String(r.name || ''),
      code: String(r.code || ''),
      downloads: Number(r.downloads || 0),
      likes: Number(r.likes || 0),
      author: maskName(String(r.username || '')),
      createdAt: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at || ''),
    }));
    return NextResponse.json({ success: true, data: { list } });
  } catch (error) {
    console.error('模组码列表读取失败:', error);
    return NextResponse.json({ error: '模组码列表读取失败' }, { status: 500 });
  }
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const { slug: rawSlug } = await params;
    const slug = (rawSlug || '').trim();
    if (!isValidGameSlug(slug)) {
      return NextResponse.json({ error: '无效的游戏地址' }, { status: 400 });
    }
    const db = await getDb();
    await ensureGamesTables();
    const auth = await authenticateUser(db, request.headers.get('authorization'));
    if (!auth.user) return NextResponse.json({ error: '请先登录后再上传模组码' }, { status: 401 });
    const userId = Number(auth.user.id);
    const game = await loadGame(db, slug);
    if (!game) return NextResponse.json({ error: '游戏不存在或未上架' }, { status: 404 });
    const gameId = Number(game.id);

    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const kind = String(body.kind || 'level') === 'mod' ? 'mod' : 'level';
    const rawName = Validator.sanitizeString(String(body.name || '')).slice(0, 30);
    const name = (rawName || '未命名作品').replace(/'/g, "''");
    const code = String(body.code || '').trim();
    if (!code || code.length < 10) {
      return NextResponse.json({ error: '分享码内容无效' }, { status: 400 });
    }
    if (code.length > 80_000) {
      return NextResponse.json({ error: '分享码过大（上限 80KB）' }, { status: 400 });
    }
    const safeCode = code.replace(/'/g, "''");

    const usernameRows = toRows(
      await db.execute(`SELECT username, email FROM users WHERE id = ${userId} LIMIT 1`)
    );
    const rawUsername = String(usernameRows[0]?.username || usernameRows[0]?.email || `玩家${userId}`);
    const username = maskName(rawUsername).replace(/'/g, "''");

    // 每用户每游戏 20 个上限：超出删最旧
    const mine = toRows(
      await db.execute(`
        SELECT id FROM game_ugc_codes
        WHERE game_id = ${gameId} AND user_id = ${userId}
        ORDER BY id DESC LIMIT 20
      `)
    );
    if (mine.length >= 20) {
      const oldestId = Number(mine[mine.length - 1].id);
      await db.execute(`DELETE FROM game_ugc_codes WHERE id = ${oldestId}`);
    }

    const ins = await db.execute(`
      INSERT INTO game_ugc_codes (game_id, user_id, username, kind, name, code)
      VALUES (${gameId}, ${userId}, '${username}', '${kind}', '${name}', '${safeCode}')
      RETURNING id
    `);
    const id = Number(toRows(ins)[0]?.id);
    return NextResponse.json({ success: true, data: { id, kind, name } });
  } catch (error) {
    console.error('模组码上传失败:', error);
    return NextResponse.json({ error: '模组码上传失败' }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const { slug: rawSlug } = await params;
    const slug = (rawSlug || '').trim();
    if (!isValidGameSlug(slug)) {
      return NextResponse.json({ error: '无效的游戏地址' }, { status: 400 });
    }
    const db = await getDb();
    await ensureGamesTables();
    const game = await loadGame(db, slug);
    if (!game) return NextResponse.json({ error: '游戏不存在或未上架' }, { status: 404 });

    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const idRaw = parseInt(String(body.id), 10);
    if (!Number.isFinite(idRaw) || idRaw <= 0) {
      return NextResponse.json({ error: '无效的分享码 ID' }, { status: 400 });
    }
    const action = String(body.action || '');
    if (action === 'like') {
      await db.execute(`UPDATE game_ugc_codes SET likes = likes + 1 WHERE id = ${idRaw}`);
    } else if (action === 'download') {
      await db.execute(`UPDATE game_ugc_codes SET downloads = downloads + 1 WHERE id = ${idRaw}`);
    } else {
      return NextResponse.json({ error: '未知操作' }, { status: 400 });
    }
    const rows = toRows(
      await db.execute(`SELECT likes, downloads FROM game_ugc_codes WHERE id = ${idRaw}`)
    );
    return NextResponse.json({
      success: true,
      data: { likes: Number(rows[0]?.likes || 0), downloads: Number(rows[0]?.downloads || 0) },
    });
  } catch (error) {
    console.error('模组码计数失败:', error);
    return NextResponse.json({ error: '模组码计数失败' }, { status: 500 });
  }
}
