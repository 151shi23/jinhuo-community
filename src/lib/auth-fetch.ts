'use client';

/**
 * 认证请求封装
 * 自动处理 401 错误并跳转到登录页
 */

// 获取当前 token
export function getAuthToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('token');
}

// 获取当前用户信息
export function getAuthUser(): any {
  if (typeof window === 'undefined') return null;
  const userStr = localStorage.getItem('user');
  if (!userStr) return null;
  try {
    return JSON.parse(userStr);
  } catch {
    return null;
  }
}

// 检查是否已登录
export function isAuthenticated(): boolean {
  return !!getAuthToken() && !!getAuthUser();
}

// 清除认证信息并跳转到登录页
export function clearAuthAndRedirect(message?: string) {
  if (typeof window === 'undefined') return;
  
  localStorage.removeItem('token');
  localStorage.removeItem('user');
  
  // 保存当前路径，登录后可以返回
  const currentPath = window.location.pathname;
  const redirectUrl = currentPath !== '/login' ? `/login?redirect=${encodeURIComponent(currentPath)}` : '/login';
  
  // 显示提示消息
  if (message) {
    const toast = document.createElement('div');
    toast.className = 'fixed top-4 left-1/2 -translate-x-1/2 bg-red-500/90 text-white px-4 py-2 rounded-lg shadow-lg z-[9999]';
    toast.textContent = message;
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 2000);
  }
  
  // 延迟跳转，让用户看到提示
  setTimeout(() => {
    window.location.href = redirectUrl;
  }, message ? 500 : 0);
}

// 带认证的 fetch 请求
export async function authFetch(
  url: string,
  options: RequestInit = {}
): Promise<Response> {
  const token = getAuthToken();
  
  // 如果没有 token，直接跳转到登录页
  if (!token) {
    clearAuthAndRedirect('请先登录');
    throw new Error('未登录');
  }
  
  // 添加 Authorization header
  const headers = new Headers(options.headers || {});
  headers.set('Authorization', `Bearer ${token}`);
  
  const response = await fetch(url, {
    ...options,
    headers,
  });
  
  // 处理 401 错误
  if (response.status === 401) {
    const data = await response.json().catch(() => ({}));
    const message = data.error || '登录已过期，请重新登录';
    clearAuthAndRedirect(message);
    throw new Error(message);
  }
  
  return response;
}

// 带认证的 JSON 请求
export async function authFetchJson<T = any>(
  url: string,
  options: RequestInit = {}
): Promise<T> {
  const response = await authFetch(url, options);
  return response.json();
}

// 带认证的 POST JSON 请求
export async function authPostJson<T = any>(
  url: string,
  body: any
): Promise<T> {
  return authFetchJson(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });
}

// 带认证的 PUT JSON 请求
export async function authPutJson<T = any>(
  url: string,
  body: any
): Promise<T> {
  return authFetchJson(url, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });
}

// 带认证的 DELETE 请求
export async function authDeleteJson<T = any>(url: string): Promise<T> {
  return authFetchJson(url, {
    method: 'DELETE',
  });
}
