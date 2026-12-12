'use client';

/**
 * AEGIS 请求工具
 * 统一携带 Authorization Bearer token（localStorage user.token 回退 token）
 */
export function getAegisToken(): string {
  try {
    const user = JSON.parse(localStorage.getItem('user') || 'null');
    if (user && user.token) return user.token as string;
  } catch {
    /* ignore */
  }
  return localStorage.getItem('token') || '';
}

export function authHeaders(): Record<string, string> {
  const token = getAegisToken();
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

export async function aegisFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const token = getAegisToken();
  const res = await fetch(path, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init?.headers || {}),
    },
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((json as { error?: string }).error || `请求失败（${res.status}）`);
  }
  // 后端统一包装为 { success, data }，此处拆出业务数据
  if (json && typeof json === 'object' && 'data' in json) {
    return (json as { data: unknown }).data as T;
  }
  return json as T;
}
