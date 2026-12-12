/**
 * 游戏平台全局配置（服务端唯一裁判的开关层）
 * - shadow_mode: true  → 影子模式（前两周默认）：AC03/04/05 命中只写 game_anticheat_flags(action='mark')，照常收分入榜
 *              false → 硬模式：弹性规则命中即拒收（flags.action='block'）
 * - AC01/AC02/AC06（凭证/一次性/频次）属结构性安全，不受影子模式影响，永远硬拒
 * - 默认每游戏物理参数（服务端下发为准，客户端值仅 fallback）：可被 game_config key='game_params:{slug}' 覆盖
 */
import { getDb } from 'coze-coding-dev-sdk';
import { toRows } from '@/lib/db/rows';

export interface GamePhysics {
  maxScorePerSec: number;   // AC03：分数增长速率上限（分/秒）
  maxScorePerGame: number;  // AC05：单局分数上限
  maxDurationSec: number;   // AC05：单局时长上限（秒）
}

export const DEFAULT_PHYSICS: GamePhysics = {
  maxScorePerSec: 1000,
  maxScorePerGame: 10_000_000,
  maxDurationSec: 86400,
};

/** 全局影子模式开关（DB game_config，读取失败时安全回退为影子开启） */
export async function isShadowMode(): Promise<boolean> {
  try {
    const db = await getDb();
    const rows = toRows<{ value: unknown }>(
      await db.execute(`SELECT value FROM game_config WHERE key = 'shadow_mode' LIMIT 1`)
    );
    const v: unknown = rows[0]?.value;
    return v === undefined || v === null ? true : v === true || v === 'true';
  } catch {
    // 配置读取失败时保守回退：影子模式（宁可放行标记，不误杀真实玩家）
    return true;
  }
}

/** 服务端下发的游戏参数（物理数值）。game_config['game_params:{slug}'] 覆盖默认值 */
export async function getGamePhysics(slug: string): Promise<GamePhysics> {
  let physics = { ...DEFAULT_PHYSICS };
  try {
    const db = await getDb();
    const safeSlug = String(slug).slice(0, 80).replace(/'/g, "''");
    const rows = toRows<{ value: Partial<GamePhysics> }>(
      await db.execute(`SELECT value FROM game_config WHERE key = 'game_params:${safeSlug}' LIMIT 1`)
    );
    const override = rows[0]?.value;
    if (override && typeof override === 'object') {
      physics = {
        maxScorePerSec: Number(override.maxScorePerSec) > 0 ? Number(override.maxScorePerSec) : physics.maxScorePerSec,
        maxScorePerGame: Number(override.maxScorePerGame) > 0 ? Number(override.maxScorePerGame) : physics.maxScorePerGame,
        maxDurationSec: Number(override.maxDurationSec) > 0 ? Number(override.maxDurationSec) : physics.maxDurationSec,
      };
    }
  } catch {
    // 读取失败用默认物理参数
  }
  return physics;
}
