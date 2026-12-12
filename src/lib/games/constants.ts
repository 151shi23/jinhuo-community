/**
 * 游戏平台常量
 */

export const GAME_CATEGORIES = [
  { key: 'action', label: '动作' },
  { key: 'parkour', label: '跑酷' },
  { key: 'puzzle', label: '解谜' },
  { key: 'casual', label: '休闲' },
  { key: 'adventure', label: '冒险' },
  { key: 'sandbox', label: '沙盒' },
  { key: 'creative', label: '创作' },
] as const;

export type GameCategory = (typeof GAME_CATEGORIES)[number]['key'];

export function isGameCategory(value: string): boolean {
  return GAME_CATEGORIES.some((c) => c.key === value);
}

export function categoryLabel(key: string): string {
  return GAME_CATEGORIES.find((c) => c.key === key)?.label || key;
}

export const GAME_STATUS_LABELS: Record<string, string> = {
  draft: '草稿',
  pending: '审核中',
  online: '已上架',
  rejected: '未通过',
  offline: '已下架',
};

export function gameStatusLabel(status: string): string {
  return GAME_STATUS_LABELS[status] || status;
}

/** 生成游戏 slug：g + 时间戳36进制 + 4位随机 */
export function generateGameSlug(): string {
  const rand = Math.random().toString(36).slice(2, 6);
  return `g${Date.now().toString(36)}${rand}`;
}

const SLUG_RE = /^[a-z0-9][a-z0-9-]{2,39}$/;

/** 校验自定义 slug：3-40 位小写字母/数字/连字符，不以连字符开头 */
export function isValidGameSlug(slug: string): boolean {
  return SLUG_RE.test(slug);
}

/** 转义 ILIKE 通配符 + 单引号 */
export function escapeLike(raw: string): string {
  return String(raw)
    .slice(0, 60)
    .replace(/\\/g, '\\\\')
    .replace(/%/g, '\\%')
    .replace(/_/g, '\\_')
    .replace(/'/g, "''");
}
