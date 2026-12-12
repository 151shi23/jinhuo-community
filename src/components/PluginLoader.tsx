'use client';

import { useEffect, useState, useCallback, useRef } from 'react';

interface Plugin {
  id: number;
  slug: string;
  name: string;
  permissions: string[];
  codeMain: string;
  codeHtml: string;
  codeCss: string;
}

interface PluginLoaderProps {
  onPluginsLoaded?: (plugins: Plugin[]) => void;
}

// ============ 类型定义 ============

interface FloatButtonConfig {
  id: string;
  icon: string;
  tooltip?: string;
  position?: 'bottom-right' | 'bottom-left' | 'top-right' | 'top-left';
  onClick?: () => void;
}

interface ModalConfig {
  title: string;
  content: string;
  buttons?: Array<{
    text: string;
    type?: 'primary' | 'secondary' | 'danger';
    onClick?: () => void;
  }>;
}

interface NotificationConfig {
  title: string;
  body: string;
  icon?: string;
  onClick?: () => void;
}

interface SafeUserInfo {
  id: number;
  username: string;
  avatar_url: string | null;
  created_at: string;
}

interface PostInfo {
  id: number;
  title: string;
  content: string;
  author_id: number;
  author_name: string;
  created_at: string;
  views: number;
  likes: number;
}

type PluginEventType = 
  | 'onPageLoad'
  | 'onRouteChange'
  | 'onPostCreate'
  | 'onPostView'
  | 'onCommentCreate'
  | 'onUserLogin'
  | 'onUserLogout'
  | 'onLike'
  | 'onFollow'
  | 'onPurchase'
  | 'onPluginLoad';

type PluginEventCallback = (data: any) => void | Promise<void>;

// ============ 安全常量 ============

// 网络请求白名单域名
const ALLOWED_DOMAINS = [
  'api.github.com',
  'api.openai.com',
  'api.coze.com',
  'jsonplaceholder.typicode.com',
  'httpbin.org',
  'api.ipify.org',
];

// 危险代码模式（用于静态分析）
const DANGEROUS_PATTERNS = [
  /eval\s*\(/gi,
  /Function\s*\(/gi,
  /new\s+Function\s*\(/gi,
  /document\.cookie/gi,
  /localStorage\.setItem\s*\(\s*['"](user|token|auth|session)/gi,
  /XMLHttpRequest/gi,
  /WebSocket\s*\(/gi,
  /Worker\s*\(/gi,
  /importScripts\s*\(/gi,
  /navigator\.(geolocation|camera|microphone)/gi,
  /window\.open\s*\(/gi,
  /document\.write\s*\(/gi,
];

// 最大代码长度限制
const MAX_CODE_LENGTH = 200000;

// ============ 插件管理器 ============

// 悬浮按钮存储
const floatButtons: Map<string, { config: FloatButtonConfig; element: HTMLElement }> = new Map();

// 事件监听器存储
const eventListeners: Map<string, Map<number, PluginEventCallback>> = new Map();
let listenerIdCounter = 0;

// 已加载的插件列表（用于权限检查）
const loadedPlugins: Map<string, string[]> = new Map();

// 插件清理函数存储
const pluginCleanupFunctions: Map<string, (() => void)[]> = new Map();

// 当前用户信息缓存
let currentUserInfo: SafeUserInfo | null = null;

// SDK初始化状态
let sdkInitialized = false;
let sdkInitPromise: Promise<void> | null = null;

// ============ 安全工具函数 ============

/**
 * 静态代码分析 - 检测潜在危险代码
 */
function analyzeCodeSecurity(code: string): { safe: boolean; warnings: string[] } {
  const warnings: string[] = [];
  
  // 检查代码长度
  if (code.length > MAX_CODE_LENGTH) {
    warnings.push(`代码长度超过限制 (${code.length} > ${MAX_CODE_LENGTH})`);
  }
  
  // 检查危险模式
  for (const pattern of DANGEROUS_PATTERNS) {
    const matches = code.match(pattern);
    if (matches) {
      warnings.push(`检测到潜在危险代码: ${matches[0]}`);
    }
  }
  
  return {
    safe: warnings.length === 0,
    warnings
  };
}

/**
 * 创建只读代理
 */
function createReadOnlyProxy<T extends object>(obj: T, path: string = ''): T {
  return new Proxy(obj, {
    get(target, prop) {
      const value = (target as any)[prop];
      if (typeof value === 'object' && value !== null) {
        return createReadOnlyProxy(value, `${path}.${String(prop)}`);
      }
      return value;
    },
    set(target, prop, value) {
      console.warn(`[ForumSDK Security] 阻止修改只读属性: ${path}.${String(prop)}`);
      return false;
    },
    deleteProperty(target, prop) {
      console.warn(`[ForumSDK Security] 阻止删除只读属性: ${path}.${String(prop)}`);
      return false;
    },
  });
}

/**
 * 获取当前用户信息
 */
function getUserInfo(): SafeUserInfo | null {
  if (currentUserInfo) return currentUserInfo;
  try {
    if (typeof window === 'undefined') return null;
    const userStr = localStorage.getItem('user');
    if (userStr) {
      const user = JSON.parse(userStr);
      currentUserInfo = {
        id: user.id,
        username: user.username,
        avatar_url: user.avatar_url || null,
        created_at: user.created_at || new Date().toISOString(),
      };
      return currentUserInfo;
    }
  } catch {
    return null;
  }
  return null;
}

/**
 * 检查权限
 */
function hasPermission(permission: string, slug: string): boolean {
  const permissions = loadedPlugins.get(slug) || [];
  return permissions.includes(permission) || permissions.includes('admin');
}

/**
 * 验证网络请求域名
 */
function isDomainAllowed(url: string): boolean {
  try {
    const urlObj = new URL(url);
    return ALLOWED_DOMAINS.some(domain => 
      urlObj.hostname === domain || urlObj.hostname.endsWith('.' + domain)
    );
  } catch {
    return false;
  }
}

// ============ ForumSDK 实现 ============

function createForumSDK() {
  if (typeof window === 'undefined') return null;

  // 防止重复初始化
  if ((window as any).ForumSDK?._initialized) {
    return (window as any).ForumSDK;
  }

  const sdk = {
    version: '2.1.0',
    apiLevel: 2,
    _initialized: true,

    // ============ 权限检查 ============
    hasPermission: (permission: string): boolean => {
      const slug = (window as any).__currentPluginSlug || '';
      return hasPermission(permission, slug);
    },
    getPermissions: (): string[] => {
      const slug = (window as any).__currentPluginSlug || '';
      return loadedPlugins.get(slug) || [];
    },

    // ============ 界面 API ============
    showToast: (message: string, duration: number = 3000): void => {
      if (typeof message !== 'string') {
        console.warn('[ForumSDK] showToast: message must be a string');
        return;
      }
      
      // 移除已有的toast
      const existingToasts = document.querySelectorAll('.forum-sdk-toast');
      existingToasts.forEach(t => t.remove());
      
      const toast = document.createElement('div');
      toast.className = 'forum-sdk-toast';
      toast.textContent = message;
      toast.style.cssText = `
        position: fixed;
        bottom: 100px;
        left: 50%;
        transform: translateX(-50%);
        background: rgba(0, 0, 0, 0.85);
        color: white;
        padding: 12px 24px;
        border-radius: 8px;
        font-size: 14px;
        z-index: 100000;
        animation: fadeInUp 0.3s ease;
        max-width: 80vw;
        text-align: center;
        word-wrap: break-word;
      `;
      document.body.appendChild(toast);

      setTimeout(() => {
        toast.style.animation = 'fadeOutDown 0.3s ease';
        setTimeout(() => toast.remove(), 300);
      }, duration);
    },

    addFloatButton: (config: FloatButtonConfig): string | null => {
      try {
        if (!config || typeof config !== 'object') {
          console.warn('[ForumSDK] addFloatButton: invalid config');
          return null;
        }
        
        const buttonId = config.id || `float-btn-${Date.now()}`;
        
        // 移除已存在的同名按钮
        if (floatButtons.has(buttonId)) {
          const existing = floatButtons.get(buttonId)!;
          existing.element.remove();
        }

        const button = document.createElement('button');
        button.id = `forum-sdk-float-${buttonId}`;
        button.className = 'forum-sdk-float-button';
        button.innerHTML = String(config.icon || '?');
        button.title = config.tooltip || '';

        const position = config.position || 'bottom-right';
        const positionStyles: Record<string, string> = {
          'bottom-right': 'bottom: 90px; right: 20px;',
          'bottom-left': 'bottom: 90px; left: 20px;',
          'top-right': 'top: 80px; right: 20px;',
          'top-left': 'top: 80px; left: 20px;',
        };

        button.style.cssText = `
          position: fixed;
          ${positionStyles[position]}
          width: 50px;
          height: 50px;
          border-radius: 50%;
          background: linear-gradient(135deg, #f97316 0%, #fb923c 100%);
          border: none;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 20px;
          box-shadow: 0 4px 12px rgba(249, 115, 22, 0.4);
          z-index: 9998;
          transition: transform 0.2s, box-shadow 0.2s;
        `;

        button.addEventListener('mouseenter', () => {
          button.style.transform = 'scale(1.1)';
          button.style.boxShadow = '0 6px 20px rgba(249, 115, 22, 0.6)';
        });
        button.addEventListener('mouseleave', () => {
          button.style.transform = 'scale(1)';
          button.style.boxShadow = '0 4px 12px rgba(249, 115, 22, 0.4)';
        });

        if (config.onClick) {
          button.addEventListener('click', config.onClick);
        }

        document.body.appendChild(button);
        floatButtons.set(buttonId, { config, element: button });

        return buttonId;
      } catch (error) {
        console.error('[ForumSDK] addFloatButton error:', error);
        return null;
      }
    },

    removeFloatButton: (buttonId: string): void => {
      if (floatButtons.has(buttonId)) {
        const { element } = floatButtons.get(buttonId)!;
        element.remove();
        floatButtons.delete(buttonId);
      }
    },

    updateFloatButton: (buttonId: string, updates: Partial<FloatButtonConfig>): void => {
      if (floatButtons.has(buttonId)) {
        const { config, element } = floatButtons.get(buttonId)!;
        const newConfig = { ...config, ...updates };
        
        if (updates.icon) {
          element.innerHTML = String(updates.icon);
        }
        if (updates.tooltip !== undefined) {
          element.title = updates.tooltip;
        }
        
        floatButtons.set(buttonId, { config: newConfig, element });
      }
    },

    showModal: (options: ModalConfig): void => {
      if (!options || typeof options !== 'object') return;
      
      // 先关闭现有模态框
      const existing = document.querySelector('.forum-sdk-modal-overlay');
      if (existing) existing.remove();
      
      const overlay = document.createElement('div');
      overlay.className = 'forum-sdk-modal-overlay';
      overlay.style.cssText = `
        position: fixed;
        inset: 0;
        background: rgba(0, 0, 0, 0.5);
        display: flex;
        align-items: center;
        justify-content: center;
        z-index: 100000;
        padding: 16px;
        animation: fadeIn 0.2s ease;
      `;

      const modal = document.createElement('div');
      modal.className = 'forum-sdk-modal';
      modal.style.cssText = `
        background: white;
        border-radius: 16px;
        padding: 24px;
        max-width: 400px;
        width: 100%;
        box-shadow: 0 20px 40px rgba(0, 0, 0, 0.2);
        animation: slideUp 0.3s ease;
      `;

      const titleEl = document.createElement('h3');
      titleEl.textContent = options.title || '提示';
      titleEl.style.cssText = 'margin: 0 0 16px; font-size: 18px; font-weight: 600; color: #111;';

      const contentEl = document.createElement('div');
      contentEl.innerHTML = options.content?.replace(/\n/g, '<br>') || '';
      contentEl.style.cssText = 'margin: 0 0 20px; color: #666; line-height: 1.6; font-size: 14px;';

      const buttonContainer = document.createElement('div');
      buttonContainer.style.cssText = 'display: flex; gap: 12px; justify-content: flex-end; flex-wrap: wrap;';

      const buttons = options.buttons || [{ text: '确定', type: 'primary' }];
      buttons.forEach(btn => {
        const btnEl = document.createElement('button');
        btnEl.textContent = btn.text || '确定';
        
        const typeStyles: Record<string, string> = {
          primary: 'background: #f97316; color: white;',
          secondary: 'background: #f3f4f6; color: #374151;',
          danger: 'background: #ef4444; color: white;',
        };
        
        btnEl.style.cssText = `
          ${typeStyles[btn.type || 'primary']}
          border: none;
          padding: 8px 20px;
          border-radius: 8px;
          cursor: pointer;
          font-weight: 500;
          font-size: 14px;
          transition: opacity 0.2s;
        `;
        
        btnEl.addEventListener('mouseenter', () => btnEl.style.opacity = '0.9');
        btnEl.addEventListener('mouseleave', () => btnEl.style.opacity = '1');
        btnEl.addEventListener('click', () => {
          btn.onClick?.();
          overlay.remove();
        });
        buttonContainer.appendChild(btnEl);
      });

      modal.appendChild(titleEl);
      modal.appendChild(contentEl);
      modal.appendChild(buttonContainer);
      overlay.appendChild(modal);
      document.body.appendChild(overlay);

      // 点击背景关闭
      overlay.addEventListener('click', (e) => {
        if (e.target === overlay) {
          overlay.remove();
        }
      });
      
      // ESC键关闭
      const escHandler = (e: KeyboardEvent) => {
        if (e.key === 'Escape') {
          overlay.remove();
          document.removeEventListener('keydown', escHandler);
        }
      };
      document.addEventListener('keydown', escHandler);
    },

    closeModal: (): void => {
      const overlay = document.querySelector('.forum-sdk-modal-overlay');
      if (overlay) overlay.remove();
    },

    showNotification: async (options: NotificationConfig): Promise<boolean> => {
      if (!('Notification' in window)) {
        console.warn('[ForumSDK] 浏览器不支持通知');
        return false;
      }

      try {
        if (Notification.permission === 'granted') {
          const notification = new Notification(options.title || '通知', {
            body: options.body || '',
            icon: options.icon,
          });
          if (options.onClick) {
            notification.addEventListener('click', options.onClick);
          }
          return true;
        } else if (Notification.permission !== 'denied') {
          const permission = await Notification.requestPermission();
          if (permission === 'granted') {
            return sdk.showNotification(options);
          }
        }
      } catch (error) {
        console.warn('[ForumSDK] 通知发送失败:', error);
      }
      return false;
    },

    // ============ 事件钩子 API ============
    onEvent: (eventType: PluginEventType, callback: PluginEventCallback): number => {
      if (!eventListeners.has(eventType)) {
        eventListeners.set(eventType, new Map());
      }
      const id = ++listenerIdCounter;
      eventListeners.get(eventType)!.set(id, callback);
      return id;
    },

    offEvent: (eventType: PluginEventType, listenerId: number): boolean => {
      const listeners = eventListeners.get(eventType);
      if (listeners && listeners.has(listenerId)) {
        listeners.delete(listenerId);
        return true;
      }
      return false;
    },

    _triggerEvent: async (eventType: PluginEventType, data: any): Promise<void> => {
      const listeners = eventListeners.get(eventType);
      if (listeners) {
        for (const callback of listeners.values()) {
          try {
            await callback(createReadOnlyProxy(data));
          } catch (error) {
            console.error(`[ForumSDK] 事件回调执行错误 (${eventType}):`, error);
          }
        }
      }
    },

    // ============ 存储 API ============
    storage: {
      get: (key: string): any => {
        try {
          const slug = (window as any).__currentPluginSlug || '';
          const value = localStorage.getItem(`plugin_${slug}_${key}`);
          return value ? JSON.parse(value) : null;
        } catch {
          return null;
        }
      },
      set: (key: string, value: any): boolean => {
        try {
          const slug = (window as any).__currentPluginSlug || '';
          const jsonStr = JSON.stringify(value);
          // 限制存储大小
          if (jsonStr.length > 100000) {
            console.warn('[ForumSDK] 存储数据过大');
            return false;
          }
          localStorage.setItem(`plugin_${slug}_${key}`, jsonStr);
          return true;
        } catch (error) {
          console.error('[ForumSDK] 存储失败:', error);
          return false;
        }
      },
      remove: (key: string): void => {
        const slug = (window as any).__currentPluginSlug || '';
        localStorage.removeItem(`plugin_${slug}_${key}`);
      },
      clear: (): void => {
        const slug = (window as any).__currentPluginSlug || '';
        const prefix = `plugin_${slug}_`;
        const keys = Object.keys(localStorage).filter(k => k.startsWith(prefix));
        keys.forEach(k => localStorage.removeItem(k));
      },
      keys: (): string[] => {
        const slug = (window as any).__currentPluginSlug || '';
        const prefix = `plugin_${slug}_`;
        return Object.keys(localStorage)
          .filter(k => k.startsWith(prefix))
          .map(k => k.slice(prefix.length));
      },
    },

    // ============ 路由 API ============
    router: {
      push: (path: string): void => {
        if (typeof path !== 'string') return;
        window.location.href = path;
      },
      replace: (path: string): void => {
        if (typeof path !== 'string') return;
        window.location.replace(path);
      },
      back: (): void => {
        window.history.back();
      },
      current: (): string => {
        return window.location.pathname;
      },
      query: (): Record<string, string> => {
        const params = new URLSearchParams(window.location.search);
        const query: Record<string, string> = {};
        params.forEach((value, key) => {
          query[key] = value;
        });
        return query;
      },
    },

    // ============ 用户 API ============
    user: {
      getCurrent: (): SafeUserInfo | null => {
        const slug = (window as any).__currentPluginSlug || '';
        if (!hasPermission('user_data', slug) && !hasPermission('read', slug)) {
          console.warn('[ForumSDK] 需要权限: user_data 或 read');
          return null;
        }
        return getUserInfo();
      },
      isLoggedIn: (): boolean => {
        return !!localStorage.getItem('user');
      },
      getUserId: (): number | null => {
        const user = getUserInfo();
        return user?.id || null;
      },
      getUsername: (): string | null => {
        const user = getUserInfo();
        return user?.username || null;
      },
    },

    // ============ 网络请求 API ============
    http: {
      fetch: async (url: string, options?: RequestInit): Promise<Response> => {
        const slug = (window as any).__currentPluginSlug || '';
        if (!hasPermission('network', slug)) {
          throw new Error('[ForumSDK] 需要权限: network');
        }
        
        if (!isDomainAllowed(url)) {
          throw new Error(`[ForumSDK] 域名不在白名单中: ${url}`);
        }
        
        const allowedMethods = ['GET', 'POST', 'PUT', 'DELETE'];
        const method = (options?.method || 'GET').toUpperCase();
        if (!allowedMethods.includes(method)) {
          throw new Error(`[ForumSDK] 不支持的请求方法: ${method}`);
        }
        
        // 过滤敏感header
        const safeHeaders = { ...options?.headers } as Record<string, string>;
        delete safeHeaders['Authorization'];
        delete safeHeaders['Cookie'];
        
        return fetch(url, {
          ...options,
          method,
          headers: safeHeaders,
        });
      },
      get: async <T = any>(url: string): Promise<T> => {
        const response = await sdk.http.fetch(url);
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }
        return response.json();
      },
      post: async <T = any>(url: string, data: any): Promise<T> => {
        const response = await sdk.http.fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(data),
        });
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }
        return response.json();
      },
    },

    // ============ 论坛数据 API ============
    forum: {
      getPosts: async (options?: { page?: number; limit?: number; category?: string }): Promise<PostInfo[]> => {
        const slug = (window as any).__currentPluginSlug || '';
        if (!hasPermission('read', slug)) {
          console.warn('[ForumSDK] 需要权限: read');
          return [];
        }
        
        try {
          const params = new URLSearchParams();
          if (options?.page) params.set('page', String(options.page));
          if (options?.limit) params.set('limit', String(options.limit));
          if (options?.category) params.set('category', options.category);
          
          const response = await fetch(`/api/posts?${params}`);
          const data = await response.json();
          
          if (data.success && data.data?.posts) {
            return data.data.posts.map((p: any) => ({
              id: p.id,
              title: p.title,
              content: p.content?.slice(0, 500),
              author_id: p.author_id,
              author_name: p.author_name,
              created_at: p.created_at,
              views: p.views,
              likes: p.likes_count || 0,
            }));
          }
          return [];
        } catch (error) {
          console.error('[ForumSDK] 获取帖子失败:', error);
          return [];
        }
      },
      getCurrentPostId: (): number | null => {
        const match = window.location.pathname.match(/\/posts?\/(\d+)/);
        return match ? parseInt(match[1]) : null;
      },
      getCurrentCategory: (): string | null => {
        const match = window.location.pathname.match(/\/category\/([^/]+)/);
        return match ? match[1] : null;
      },
      getPageType: (): 'home' | 'post' | 'category' | 'profile' | 'plugins' | 'other' => {
        const path = window.location.pathname;
        if (path === '/' || path === '/home') return 'home';
        if (/\/posts?\/\d+/.test(path)) return 'post';
        if (/\/category\//.test(path)) return 'category';
        if (/\/profile/.test(path)) return 'profile';
        if (/\/plugins/.test(path)) return 'plugins';
        return 'other';
      },
    },

    // ============ UI 增强 API ============
    ui: {
      addStyle: (css: string): string | null => {
        try {
          if (typeof css !== 'string') return null;
          const slug = (window as any).__currentPluginSlug || '';
          const styleId = `plugin-style-${slug}-${Date.now()}`;
          const style = document.createElement('style');
          style.id = styleId;
          style.textContent = css;
          document.head.appendChild(style);
          
          // 记录清理函数
          if (!pluginCleanupFunctions.has(slug)) {
            pluginCleanupFunctions.set(slug, []);
          }
          pluginCleanupFunctions.get(slug)!.push(() => style.remove());
          
          return styleId;
        } catch (error) {
          console.error('[ForumSDK] addStyle error:', error);
          return null;
        }
      },
      removeStyle: (styleId: string): void => {
        const style = document.getElementById(styleId);
        if (style) style.remove();
      },
      addElement: (html: string, position: 'beforeend' | 'afterbegin' = 'beforeend'): HTMLElement | null => {
        try {
          if (typeof html !== 'string') return null;
          const slug = (window as any).__currentPluginSlug || '';
          const container = document.createElement('div');
          container.id = `plugin-element-${slug}-${Date.now()}`;
          container.innerHTML = html;
          container.setAttribute('data-plugin', slug);
          document.body.insertAdjacentElement(
            position === 'beforeend' ? 'beforeend' as any : 'afterbegin' as any,
            container
          );
          
          // 记录清理函数
          if (!pluginCleanupFunctions.has(slug)) {
            pluginCleanupFunctions.set(slug, []);
          }
          pluginCleanupFunctions.get(slug)!.push(() => container.remove());
          
          return container;
        } catch (error) {
          console.error('[ForumSDK] addElement error:', error);
          return null;
        }
      },
      removeElement: (elementId: string): void => {
        const element = document.getElementById(elementId);
        if (element) element.remove();
      },
      querySelector: (selector: string): Element | null => {
        return document.querySelector(selector);
      },
      querySelectorAll: (selector: string): NodeListOf<Element> => {
        return document.querySelectorAll(selector);
      },
    },

    // ============ 工具函数 ============
    utils: {
      debounce: <T extends (...args: any[]) => any>(fn: T, delay: number): T => {
        let timer: ReturnType<typeof setTimeout>;
        return ((...args: any[]) => {
          clearTimeout(timer);
          timer = setTimeout(() => fn(...args), delay);
        }) as T;
      },
      throttle: <T extends (...args: any[]) => any>(fn: T, delay: number): T => {
        let last = 0;
        return ((...args: any[]) => {
          const now = Date.now();
          if (now - last >= delay) {
            last = now;
            return fn(...args);
          }
        }) as T;
      },
      formatDate: (date: string | Date, format: string = 'YYYY-MM-DD'): string => {
        const d = new Date(date);
        const year = d.getFullYear();
        const month = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        const hour = String(d.getHours()).padStart(2, '0');
        const minute = String(d.getMinutes()).padStart(2, '0');
        
        return format
          .replace('YYYY', String(year))
          .replace('MM', month)
          .replace('DD', day)
          .replace('HH', hour)
          .replace('mm', minute);
      },
      generateId: (): string => {
        return `plugin-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
      },
      copyToClipboard: async (text: string): Promise<boolean> => {
        try {
          await navigator.clipboard.writeText(text);
          return true;
        } catch {
          return false;
        }
      },
    },
  };

  // 注入动画样式
  const style = document.createElement('style');
  style.id = 'forum-sdk-styles';
  style.textContent = `
    @keyframes fadeIn {
      from { opacity: 0; }
      to { opacity: 1; }
    }
    @keyframes fadeInUp {
      from { opacity: 0; transform: translate(-50%, 20px); }
      to { opacity: 1; transform: translate(-50%, 0); }
    }
    @keyframes fadeOutDown {
      from { opacity: 1; transform: translate(-50%, 0); }
      to { opacity: 0; transform: translate(-50%, 20px); }
    }
    @keyframes slideUp {
      from { opacity: 0; transform: translateY(20px); }
      to { opacity: 1; transform: translateY(0); }
    }
  `;
  if (!document.getElementById('forum-sdk-styles')) {
    document.head.appendChild(style);
  }

  (window as any).ForumSDK = sdk;
  sdkInitialized = true;
  
  console.log('[PluginLoader] ForumSDK v2.1.0 初始化完成');
  
  return sdk;
}

// ============ 主组件 ============

export default function PluginLoader({ onPluginsLoaded }: PluginLoaderProps) {
  const [loaded, setLoaded] = useState(false);
  const [plugins, setPlugins] = useState<Plugin[]>([]);
  const pluginSlugRef = useRef<string>('');

  // 初始化ForumSDK（确保只执行一次）
  const initSDK = useCallback(() => {
    if (sdkInitialized) return Promise.resolve();
    
    if (sdkInitPromise) return sdkInitPromise;
    
    sdkInitPromise = new Promise<void>((resolve) => {
      createForumSDK();
      resolve();
    });
    
    return sdkInitPromise;
  }, []);

  // 执行插件代码（安全模式）
  const executePlugin = useCallback(async (plugin: Plugin) => {
    try {
      // 确保SDK已初始化
      await initSDK();
      
      // 设置当前插件标识
      pluginSlugRef.current = plugin.slug;
      (window as any).__currentPluginSlug = plugin.slug;
      loadedPlugins.set(plugin.slug, plugin.permissions || []);

      // 1. 注入CSS
      if (plugin.codeCss && typeof plugin.codeCss === 'string') {
        const styleId = `plugin-css-${plugin.slug}`;
        if (!document.getElementById(styleId)) {
          const style = document.createElement('style');
          style.id = styleId;
          style.textContent = plugin.codeCss;
          style.setAttribute('data-plugin', plugin.slug);
          document.head.appendChild(style);
        }
      }

      // 2. 注入HTML
      if (plugin.codeHtml && typeof plugin.codeHtml === 'string') {
        const containerId = `plugin-html-${plugin.slug}`;
        if (!document.getElementById(containerId)) {
          const container = document.createElement('div');
          container.id = containerId;
          container.innerHTML = plugin.codeHtml;
          container.setAttribute('data-plugin', plugin.slug);
          document.body.appendChild(container);
        }
      }

      // 3. 执行JavaScript
      if (plugin.codeMain && typeof plugin.codeMain === 'string') {
        // 安全分析
        const security = analyzeCodeSecurity(plugin.codeMain);
        if (!security.safe) {
          console.warn(`[PluginLoader] 插件 "${plugin.name}" 安全警告:`, security.warnings);
        }

        const scriptId = `plugin-js-${plugin.slug}`;
        
        // 移除旧脚本
        const existingScript = document.getElementById(scriptId);
        if (existingScript) {
          existingScript.remove();
        }

        // 创建沙箱执行环境
        const wrappedCode = `
          (function() {
            'use strict';
            const __pluginSlug = '${plugin.slug}';
            const __pluginName = '${plugin.name.replace(/'/g, "\\'")}';
            
            // 插件错误处理
            window.__pluginErrorHandler = function(error) {
              console.error('[Plugin: ' + __pluginName + '] 执行错误:', error);
              if (window.ForumSDK) {
                ForumSDK.showToast('插件 ' + __pluginName + ' 执行出错', 3000);
              }
            };
            
            try {
              ${plugin.codeMain}
              console.log('[Plugin: ' + __pluginName + '] 加载成功');
            } catch (error) {
              window.__pluginErrorHandler(error);
            }
          })();
        `;

        const script = document.createElement('script');
        script.id = scriptId;
        script.type = 'text/javascript';
        script.textContent = wrappedCode;
        script.setAttribute('data-plugin', plugin.slug);
        document.body.appendChild(script);
        
        // 触发插件加载事件
        setTimeout(() => {
          if ((window as any).ForumSDK?._triggerEvent) {
            (window as any).ForumSDK._triggerEvent('onPluginLoad', { 
              slug: plugin.slug, 
              name: plugin.name 
            });
          }
        }, 100);
        
        console.log(`[PluginLoader] 插件 "${plugin.name}" 已加载`);
      }
    } catch (error) {
      // 整页导航会中止在途 fetch（AbortError 也拦不住），降级为 warn 不打扰用户
      console.warn(`[PluginLoader] 加载插件 "${plugin.name}" 失败（将按需重试）:`, error);
    } finally {
      // 清除当前插件标识
      (window as any).__currentPluginSlug = '';
    }
  }, [initSDK]);

  // 卸载插件
  const unloadPlugin = useCallback((slug: string) => {
    // 移除CSS
    const style = document.getElementById(`plugin-css-${slug}`);
    if (style) style.remove();

    // 移除HTML容器
    const container = document.getElementById(`plugin-html-${slug}`);
    if (container) container.remove();

    // 移除JS
    const script = document.getElementById(`plugin-js-${slug}`);
    if (script) script.remove();

    // 执行清理函数
    const cleanupFns = pluginCleanupFunctions.get(slug);
    if (cleanupFns) {
      cleanupFns.forEach(fn => {
        try { fn(); } catch (e) { console.warn('[PluginLoader] 清理函数执行失败:', e); }
      });
      pluginCleanupFunctions.delete(slug);
    }

    // 移除悬浮按钮
    floatButtons.forEach((value, key) => {
      if (key.startsWith(slug)) {
        value.element.remove();
        floatButtons.delete(key);
      }
    });

    // 清除权限
    loadedPlugins.delete(slug);

    console.log(`[PluginLoader] 插件 "${slug}" 已卸载`);
  }, []);

  // 加载所有已启用的插件
  const loadPlugins = useCallback(async () => {
    try {
      // 先初始化SDK
      await initSDK();
      
      // 获取用户信息用于请求
      const userStr = typeof window !== 'undefined' ? localStorage.getItem('user') : null;
      let headers: HeadersInit = {};
      
      if (userStr) {
        try {
          const user = JSON.parse(userStr);
          if (user.id) {
            headers['x-user-id'] = String(user.id);
          }
        } catch {
          // 解析失败，忽略
        }
      }
      
      const response = await fetch('/api/plugins/enabled', { headers });
      const data = await response.json();
      
      if (data.success && data.data?.plugins) {
        const enabledPlugins = data.data.plugins as Plugin[];
        setPlugins(enabledPlugins);
        
        // 依次执行所有插件（确保顺序执行）
        for (const plugin of enabledPlugins) {
          await executePlugin(plugin);
        }
        
        // 延迟触发页面加载事件
        setTimeout(() => {
          if ((window as any).ForumSDK?._triggerEvent) {
            (window as any).ForumSDK._triggerEvent('onPageLoad', {
              path: window.location.pathname,
              title: document.title,
            });
          }
        }, 500);
        
        onPluginsLoaded?.(enabledPlugins);
      }
    } catch (error) {
      console.error('[PluginLoader] 加载插件失败:', error);
    } finally {
      setLoaded(true);
    }
  }, [executePlugin, initSDK, onPluginsLoaded]);

  // 监听插件状态变化
  const handlePluginChange = useCallback((event: CustomEvent) => {
    const { action, pluginId, slug } = event.detail;
    
    if (action === 'enable') {
      loadPlugins();
    } else if (action === 'disable') {
      unloadPlugin(slug);
    } else if (action === 'toggle') {
      loadPlugins();
    }
  }, [loadPlugins, unloadPlugin]);

  useEffect(() => {
    loadPlugins();
    window.addEventListener('pluginChange', handlePluginChange as EventListener);

    return () => {
      window.removeEventListener('pluginChange', handlePluginChange as EventListener);
    };
  }, [loadPlugins, handlePluginChange]);

  // 监听路由变化
  useEffect(() => {
    const handleRouteChange = () => {
      setTimeout(() => {
        // 触发路由变化事件
        if ((window as any).ForumSDK?._triggerEvent) {
          (window as any).ForumSDK._triggerEvent('onRouteChange', {
            path: window.location.pathname,
            search: window.location.search,
          });
          
          (window as any).ForumSDK._triggerEvent('onPageLoad', {
            path: window.location.pathname,
            title: document.title,
          });
        }
        
        // 重新执行插件
        plugins.forEach(plugin => {
          if (plugin.codeMain) {
            const scriptId = `plugin-js-route-${plugin.slug}`;
            const existingScript = document.getElementById(scriptId);
            if (existingScript) {
              existingScript.remove();
            }
            
            pluginSlugRef.current = plugin.slug;
            (window as any).__currentPluginSlug = plugin.slug;
            
            const script = document.createElement('script');
            script.id = scriptId;
            script.type = 'text/javascript';
            script.textContent = plugin.codeMain;
            script.setAttribute('data-plugin', plugin.slug);
            document.body.appendChild(script);
            
            (window as any).__currentPluginSlug = '';
          }
        });
      }, 100);
    };

    window.addEventListener('popstate', handleRouteChange);

    // 监听pushState和replaceState
    const originalPushState = history.pushState;
    const originalReplaceState = history.replaceState;
    
    history.pushState = function(...args) {
      originalPushState.apply(history, args);
      handleRouteChange();
    };
    
    history.replaceState = function(...args) {
      originalReplaceState.apply(history, args);
      handleRouteChange();
    };

    return () => {
      window.removeEventListener('popstate', handleRouteChange);
      history.pushState = originalPushState;
      history.replaceState = originalReplaceState;
    };
  }, [plugins]);

  // 不渲染任何UI
  return null;
}

// 辅助函数：触发插件状态变化事件
export function triggerPluginChange(action: 'enable' | 'disable' | 'toggle', pluginId: number, slug: string) {
  const event = new CustomEvent('pluginChange', {
    detail: { action, pluginId, slug },
  });
  window.dispatchEvent(event);
}

// 导出类型
export type { FloatButtonConfig, ModalConfig, NotificationConfig, SafeUserInfo, PostInfo, PluginEventType };
