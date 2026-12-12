/**
 * coze-coding-dev-sdk 的 db.execute() 返回 QueryResult（含 rows 数组），
 * 部分场景可能直接返回数组。此工具统一转为行数组，避免逐处判断。
 */
export function toRows<T = any>(result: unknown): T[] {
  if (Array.isArray(result)) return result as T[];
  const r = result as { rows?: T[] } | null | undefined;
  return (r?.rows ?? []) as T[];
}

/**
 * 从结果中取出第一行（不存在则返回 undefined）
 */
export function firstRow<T = any>(result: unknown): T | undefined {
  const rows = toRows<T>(result);
  return rows.length > 0 ? rows[0] : undefined;
}
