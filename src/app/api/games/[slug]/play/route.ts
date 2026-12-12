/**
 * 游戏游玩门票 + 每局会话 - POST /api/games/[slug]/play
 * - 登录 + AEGIS game_play 门禁
 * - 校验游戏 online + 免费（付费游戏购买流程在后续期数开放）
 * - 签发 10 分钟 play_token（game_play_tokens，兼容存量链路）+ game_sessions 会话：
 *   sessionToken（一次性结算凭证，绑定用户+游戏）+ seed（本局随机种子，服务端生成）
 *   + config（服务端下发的游戏参数：物理数值等，官方游戏以服务端下发为准）
 * - 调试逃生通道：body.debug=true → is_debug 会话（反作弊只记录不拒收、可反复上报、成绩不入正式榜）
 */
export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { randomUUID, createHash, randomBytes } from 'crypto';
import { getDb } from 'coze-coding-dev-sdk';
import { toRows } from '@/lib/db/rows';
import { ensureGamesTables } from '../../../lib/ensure-tables';
import { authenticateUser } from '@/lib/security';
import { guardFeature } from '@/lib/aegis/punish';
import { isValidGameSlug } from '@/lib/games/constants';
import { getGamePhysics } from '@/lib/games/config';

export const PLAY_TOKEN_TTL_SEC = 600; // 门票有效期 10 分钟

export async function POST(request: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const { slug: rawSlug } = await params;
    const slug = (rawSlug || '').trim();
    if (!isValidGameSlug(slug)) {
      return NextResponse.json({ error: '无效的游戏地址' }, { status: 400 });
    }

    const db = await getDb();
    const auth = await authenticateUser(db, request.headers.get('authorization'));
    if (!auth.user) {
      return NextResponse.json({ error: '请先登录后再开始游戏' }, { status: 401 });
    }
    const userId = auth.user.id;

    // 调试逃生通道：请求体显式声明 debug=true（play 页由 ?debug=1 / localStorage 组装）
    const reqBody = await request.json().catch(() => ({}));
    const isDebug = reqBody?.debug === true;

    // AEGIS 游戏游玩处罚检查
    const denied = await guardFeature(userId, 'game_play');
    if (denied) return denied;

    await ensureGamesTables();

    const safeSlug = slug.replace(/'/g, "''");
    const games = toRows(
      await db.execute(`
        SELECT id, name, slug, status, price_coins, file_key, game_type, builtin_key
        FROM games
        WHERE slug = '${safeSlug}' AND status = 'online'
        LIMIT 1
      `)
    );
    if (games.length === 0) {
      return NextResponse.json({ error: '游戏不存在或未上架' }, { status: 404 });
    }
    const game = games[0];

    if (Number(game.price_coins || 0) > 0) {
      return NextResponse.json({ error: '付费游戏的购买流程即将开放，敬请期待' }, { status: 400 });
    }
    const isBuiltin = String(game.game_type || 'html5') === 'builtin';
    if (!isBuiltin && !game.file_key) {
      return NextResponse.json({ error: '游戏包缺失，暂时无法游玩' }, { status: 400 });
    }

    // 签发门票（DB 墙上时间 +10 分钟，过期判定在 SQL 侧完成）
    const token = randomUUID().replace(/-/g, '');
    await db.execute(`
      INSERT INTO game_play_tokens (token, game_id, user_id, expires_at)
      VALUES ('${token}', ${game.id}, ${userId}, NOW() + INTERVAL '${PLAY_TOKEN_TTL_SEC} seconds')
    `);

    // 每局会话：一次性结算凭证 + 服务端随机种子 + 服务端物理参数（客户端值只做 fallback）
    const sessionToken = randomUUID().replace(/-/g, '');
    const seed = randomBytes(12).toString('hex');
    const physics = await getGamePhysics(slug);
    const serverConfig = { physics, serverTime: Date.now(), debug: isDebug };
    await db.execute(`
      INSERT INTO game_sessions (session_token, game_id, user_id, seed, config, is_debug, expires_at)
      VALUES ('${sessionToken}', ${game.id}, ${userId}, '${seed}', '${JSON.stringify(serverConfig).replace(/'/g, "''")}'::jsonb, ${isDebug}, NOW() + INTERVAL '${PLAY_TOKEN_TTL_SEC} seconds')
    `);

    await db.execute(`
      UPDATE games SET play_count = play_count + 1 WHERE id = ${game.id}
    `);

    return NextResponse.json({
      success: true,
      data: {
        playToken: token,
        sessionToken,
        seed,
        config: serverConfig,
        expiresInSec: PLAY_TOKEN_TTL_SEC,
        // B5：资源代理长缓存的版本因子（包 file_key 的哈希），包更新后 iframe URL 变化自然失效
        assetsVersion: game.file_key
          ? createHash('sha1').update(String(game.file_key)).digest('hex').slice(0, 10)
          : '',
        game: {
          id: game.id,
          slug: game.slug,
          name: game.name,
          gameType: String(game.game_type || 'html5'),
          builtinKey: game.builtin_key ? String(game.builtin_key) : null,
        },
      },
    });
  } catch (error) {
    console.error('[Games] 签发游玩门票失败:', error);
    return NextResponse.json({ error: '开始游戏失败，请稍后重试' }, { status: 500 });
  }
}
