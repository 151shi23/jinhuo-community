/**
 * 站内跳转安全校验（防开放重定向）
 * 仅接受站内相对路径：以 / 开头、不以 // 或 /\ 开头、无换行
 */
export function isSafeRedirect(p: string | null | undefined): boolean {
  if (!p) return false;
  if (!p.startsWith('/')) return false;
  if (p.startsWith('//') || p.startsWith('/\\')) return false;
  if (/[\r\n]/.test(p)) return false;
  return true;
}

/** 安全取值：非法 redirect 一律回退到 fallback */
export function safeRedirectOr(p: string | null | undefined, fallback: string): string {
  return isSafeRedirect(p) ? (p as string) : fallback;
}
