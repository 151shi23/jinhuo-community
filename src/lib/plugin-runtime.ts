/**
 * 插件运行时引擎
 * 
 * 核心职责：
 * 1. 加载和解析插件代码
 * 2. 执行钩子回调
 * 3. 提供插件上下文
 * 4. 沙箱隔离
 * 5. API管理
 */

import { getDb } from 'coze-coding-dev-sdk';
import type { 
  Plugin, 
  PluginVersion, 
  HookType, 
  PluginPermissionLevel,
  PluginConfig,
} from './plugin-schema';

// ==================== 类型定义 ====================

/** 插件上下文 */
export interface PluginContext {
  // 插件信息
  pluginId: number;
  pluginSlug: string;
  version: string;
  
  // 用户信息
  getUserId: () => number | null;
  getUser: () => Promise<UserData | null>;
  
  // 配置
  getSettings: () => Record<string, unknown>;
  getSetting: (key: string) => unknown;
  
  // 数据库
  db: {
    query: (sql: string, params?: unknown[]) => Promise<QueryResult>;
    transaction: <T>(fn: () => Promise<T>) => Promise<T>;
  };
  
  // 论坛API
  forum: ForumAPI;
  
  // 渲染
  renderTemplate: (name: string, data: Record<string, unknown>) => Promise<string>;
  renderReact: (component: unknown, props: Record<string, unknown>) => string;
  injectHTML: (selector: string, html: string) => void;
  
  // UI交互
  showToast: (message: string, type: 'success' | 'error' | 'info') => void;
  showModal: (options: ModalOptions) => void;
  refreshUI: () => void;
  
  // 事件
  registerEventHandler: (selector: string, event: string, handler: Function) => void;
  
  // API调用
  callApi: (apiName: string, params?: unknown) => Promise<unknown>;
  callPluginApi: (pluginSlug: string, apiName: string, params?: unknown) => Promise<unknown>;
  
  // 权限
  hasPermission: (permission: PluginPermissionLevel) => boolean;
  
  // 状态
  state: Record<string, unknown>;
  
  // 日志
  log: (level: 'info' | 'warn' | 'error' | 'debug', message: string, data?: unknown) => void;
}

/** 钩子上下文 */
export interface HookContext extends PluginContext {
  // 钩子特定数据
  postData?: PostData;
  commentData?: CommentData;
  userData?: UserData;
  pageData?: PageData;
  
  // 请求上下文
  path?: string;
  method?: string;
  body?: unknown;
  query?: Record<string, string>;
  
  // 响应控制
  blocked?: boolean;
  reason?: string;
  
  // 返回值
  html?: string;
  response?: {
    status: number;
    body: unknown;
  };
}

/** 用户数据 */
export interface UserData {
  id: number;
  email: string;
  username: string | null;
  avatar: string | null;
  bio: string | null;
  experience: number;
  contribution_points: number;
  ban_status: string;
  created_at: Date;
}

/** 帖子数据 */
export interface PostData {
  postId: number;
  userId: number;
  title: string;
  content: string;
  channelId?: number;
  [key: string]: unknown;
}

/** 评论数据 */
export interface CommentData {
  commentId: number;
  postId: number;
  userId: number;
  content: string;
  [key: string]: unknown;
}

/** 页面数据 */
export interface PageData {
  path: string;
  title?: string;
  [key: string]: unknown;
}

/** 查询结果 */
export interface QueryResult {
  rows: Record<string, unknown>[];
  rowCount: number | null;
}

/** 论坛API */
export interface ForumAPI {
  getUser: (userId: number) => Promise<UserData | null>;
  updateUserPoints: (userId: number, change: number, reason?: string) => Promise<void>;
  sendNotification: (userId: number, notification: NotificationData) => Promise<void>;
  checkPermission: (userId: number, permission: string) => Promise<boolean>;
  createPost: (data: Partial<PostData>) => Promise<PostData>;
  deletePost: (postId: number) => Promise<void>;
}

/** 通知数据 */
export interface NotificationData {
  type: string;
  title: string;
  content: string;
  link?: string;
}

/** 模态框选项 */
export interface ModalOptions {
  title: string;
  content: string;
  buttons?: {
    text: string;
    action: () => void;
    style?: 'primary' | 'secondary' | 'danger';
  }[];
}

/** 钩子回调 */
export type HookCallback = (context: HookContext) => Promise<HookContext | void | string | unknown>;

/** 已注册的钩子 */
interface RegisteredHook {
  pluginId: number;
  pluginSlug: string;
  callback: HookCallback;
  priority: number;
}

/** 已注册的API */
interface RegisteredApi {
  pluginId: number;
  pluginSlug: string;
  name: string;
  handler: (context: PluginContext, params?: unknown) => Promise<unknown>;
  isPublic: boolean;
}

/** 已加载的插件 */
interface LoadedPlugin {
  id: number;
  slug: string;
  config: PluginConfig;
  hooks: Map<HookType, HookCallback>;
  apis: Map<string, (context: PluginContext, params?: unknown) => Promise<unknown>>;
  permissions: PluginPermissionLevel[];
  settings: Record<string, unknown>;
  state: Record<string, unknown>;
}

// ==================== 插件引擎 ====================

class PluginEngine {
  private static instance: PluginEngine;
  private loadedPlugins: Map<number, LoadedPlugin> = new Map();
  private registeredHooks: Map<HookType, RegisteredHook[]> = new Map();
  private registeredApis: Map<string, RegisteredApi> = new Map();
  private initialized: boolean = false;

  private constructor() {}

  static getInstance(): PluginEngine {
    if (!PluginEngine.instance) {
      PluginEngine.instance = new PluginEngine();
    }
    return PluginEngine.instance;
  }

  /**
   * 初始化插件引擎
   */
  async initialize(): Promise<void> {
    if (this.initialized) return;

    console.log('[PluginEngine] 正在初始化插件引擎...');
    
    // 加载所有已安装且已启用的插件
    await this.loadEnabledPlugins();
    
    this.initialized = true;
    console.log('[PluginEngine] 插件引擎初始化完成');
  }

  /**
   * 加载所有已启用的插件
   */
  private async loadEnabledPlugins(): Promise<void> {
    try {
      const db = await getDb();
      
      // 获取所有已批准的插件
      const result = await db.execute(`
        SELECT p.*, pv.code_main, pv.code_config
        FROM plugins p
        JOIN plugin_versions pv ON p.id = pv.plugin_id
        WHERE p.status = 'approved' AND pv.status = 'approved'
        ORDER BY p.created_at ASC
      `);

      for (const row of result.rows) {
        try {
          await this.loadPlugin(row as unknown as Plugin & { code_main: string; code_config: PluginConfig });
        } catch (error) {
          console.error(`[PluginEngine] 加载插件 ${row.slug} 失败:`, error);
        }
      }
    } catch (error) {
      console.error('[PluginEngine] 加载插件列表失败:', error);
    }
  }

  /**
   * 加载单个插件
   */
  async loadPlugin(plugin: Plugin & { code_main: string; code_config: PluginConfig }): Promise<void> {
    const { id, slug, code_main, code_config, permissions } = plugin;

    console.log(`[PluginEngine] 正在加载插件: ${slug}`);

    // 创建插件状态
    const state: Record<string, unknown> = {};

    // 解析插件代码
    const pluginModule = await this.parsePluginCode(code_main, code_config);
    
    if (!pluginModule) {
      throw new Error('插件代码解析失败');
    }

    // 创建已加载插件对象
    const loadedPlugin: LoadedPlugin = {
      id,
      slug,
      config: code_config,
      hooks: new Map(),
      apis: new Map(),
      permissions: permissions as PluginPermissionLevel[],
      settings: {},
      state,
    };

    // 注册钩子
    if (code_config.hooks) {
      for (const hookType of code_config.hooks) {
        const callback = pluginModule[hookType];
        if (typeof callback === 'function') {
          const typedCallback = callback as HookCallback;
          loadedPlugin.hooks.set(hookType, typedCallback);
          this.registerHook(id, slug, hookType, typedCallback, 100);
        }
      }
    }

    // 注册API
    if (pluginModule.apis) {
      for (const [name, handler] of Object.entries(pluginModule.apis)) {
        if (typeof handler === 'function') {
          loadedPlugin.apis.set(name, handler as (context: PluginContext, params?: unknown) => Promise<unknown>);
          this.registerApi(id, slug, name, handler as (context: PluginContext, params?: unknown) => Promise<unknown>, true);
        }
      }
    }

    // 存储已加载的插件
    this.loadedPlugins.set(id, loadedPlugin);
    
    console.log(`[PluginEngine] 插件 ${slug} 加载完成`);
  }

  /**
   * 解析插件代码
   */
  private async parsePluginCode(code: string, config: PluginConfig): Promise<Record<string, unknown> | null> {
    try {
      // 在沙箱环境中执行代码
      // 注意：实际生产环境需要更严格的沙箱隔离
      const wrappedCode = `
        (function() {
          ${code}
          return typeof module !== 'undefined' ? module.exports : (typeof exports !== 'undefined' ? exports : {});
        })()
      `;
      
      // 使用Function构造器执行（简化版沙箱）
      // 生产环境应使用VM2或isolated-vm
      const result = new Function('require', 'module', 'exports', wrappedCode)(
        () => ({}), // 限制require
        { exports: {} },
        {}
      );
      
      return result;
    } catch (error) {
      console.error('[PluginEngine] 解析插件代码失败:', error);
      return null;
    }
  }

  /**
   * 注册钩子
   */
  private registerHook(
    pluginId: number,
    pluginSlug: string,
    hookType: HookType,
    callback: HookCallback,
    priority: number
  ): void {
    if (!this.registeredHooks.has(hookType)) {
      this.registeredHooks.set(hookType, []);
    }

    const hooks = this.registeredHooks.get(hookType)!;
    hooks.push({ pluginId, pluginSlug, callback, priority });
    
    // 按优先级排序
    hooks.sort((a, b) => a.priority - b.priority);
  }

  /**
   * 注册API
   */
  private registerApi(
    pluginId: number,
    pluginSlug: string,
    name: string,
    handler: (context: PluginContext, params?: unknown) => Promise<unknown>,
    isPublic: boolean
  ): void {
    const fullName = `${pluginSlug}.${name}`;
    this.registeredApis.set(fullName, {
      pluginId,
      pluginSlug,
      name,
      handler,
      isPublic,
    });
  }

  /**
   * 执行钩子
   */
  async executeHook<T extends HookContext>(
    hookType: HookType,
    context: T
  ): Promise<T> {
    const hooks = this.registeredHooks.get(hookType);
    
    if (!hooks || hooks.length === 0) {
      return context;
    }

    let result = context;

    for (const hook of hooks) {
      try {
        const pluginContext = this.createPluginContext(hook.pluginId, context);
        const hookResult = await hook.callback({ ...pluginContext, ...context });

        if (hookResult !== undefined) {
          if (typeof hookResult === 'string') {
            result.html = hookResult;
          } else if (typeof hookResult === 'object') {
            result = { ...result, ...hookResult } as T;
          }
        }

        // 如果钩子阻止了操作，停止执行后续钩子
        if (result.blocked) {
          break;
        }
      } catch (error) {
        console.error(`[PluginEngine] 钩子执行失败 (${hook.pluginSlug}.${hookType}):`, error);
        await this.logPluginError(hook.pluginId, hookType, error);
      }
    }

    return result;
  }

  /**
   * 调用插件API
   */
  async callApi(
    pluginSlug: string,
    apiName: string,
    params: unknown,
    context: Partial<PluginContext>
  ): Promise<unknown> {
    const fullName = `${pluginSlug}.${apiName}`;
    const api = this.registeredApis.get(fullName);

    if (!api) {
      throw new Error(`API ${fullName} 不存在`);
    }

    const loadedPlugin = this.loadedPlugins.get(api.pluginId);
    if (!loadedPlugin) {
      throw new Error(`插件 ${pluginSlug} 未加载`);
    }

    const pluginContext = this.createPluginContext(api.pluginId, context);
    return await api.handler(pluginContext, params);
  }

  /**
   * 创建插件上下文
   */
  private createPluginContext(
    pluginId: number,
    partialContext: Partial<PluginContext> = {}
  ): PluginContext {
    const plugin = this.loadedPlugins.get(pluginId);
    
    if (!plugin) {
      throw new Error(`插件 ${pluginId} 未加载`);
    }

    const context: PluginContext = {
      pluginId,
      pluginSlug: plugin.slug,
      version: plugin.config.version,
      
      getUserId: () => partialContext.getUserId?.() ?? null,
      getUser: async () => partialContext.getUser?.() ?? null,
      
      getSettings: () => plugin.settings,
      getSetting: (key: string) => plugin.settings[key],
      
      db: {
        query: async (sql: string, params?: unknown[]) => {
          const db = await getDb();
          return db.execute(sql);
        },
        transaction: async <T>(fn: () => Promise<T>): Promise<T> => {
          const db = await getDb();
          await db.execute('BEGIN');
          try {
            const result = await fn();
            await db.execute('COMMIT');
            return result;
          } catch (error) {
            await db.execute('ROLLBACK');
            throw error;
          }
        },
      },
      
      forum: {
        getUser: async (userId: number) => {
          const db = await getDb();
          const result = await db.execute(`SELECT * FROM users WHERE id = ${userId}`);
          if (result.rows.length === 0) return null;
          const row = result.rows[0];
          return {
            id: row.id as number,
            email: row.email as string,
            username: row.username as string | null,
            avatar: row.avatar as string | null,
            bio: row.bio as string | null,
            experience: row.experience as number,
            contribution_points: row.contribution_points as number,
            ban_status: row.ban_status as string,
            created_at: row.created_at as Date,
          } as UserData;
        },
        updateUserPoints: async (userId: number, change: number, reason?: string) => {
          const db = await getDb();
          await db.execute(`
            UPDATE users SET contribution_points = contribution_points + ${change} WHERE id = ${userId}
          `);
          // 记录积分变动
          await db.execute(`
            INSERT INTO point_histories (user_id, change, reason, created_at)
            VALUES (${userId}, ${change}, '${reason || '插件操作'}', NOW())
          `);
        },
        sendNotification: async (userId: number, notification: NotificationData) => {
          const db = await getDb();
          await db.execute(`
            INSERT INTO notifications (user_id, type, content, is_read, created_at)
            VALUES (${userId}, '${notification.type}', '${`${notification.title}\n${notification.content}`.replace(/'/g, "''")}', false, NOW())
          `);
        },
        checkPermission: async (userId: number, permission: string) => {
          // 简化的权限检查
          const db = await getDb();
          const result = await db.execute(`SELECT email FROM users WHERE id = ${userId}`);
          if (result.rows.length === 0) return false;
          // 管理员检查
          const adminEmails = process.env.ADMIN_EMAILS?.split(',') || [];
          return adminEmails.includes(result.rows[0].email as string);
        },
        createPost: async (data: Partial<PostData>) => {
          const db = await getDb();
          const result = await db.execute(`
            INSERT INTO posts (user_id, title, content, channel_id, created_at)
            VALUES (${data.userId}, '${data.title}', '${data.content}', ${data.channelId || 'NULL'}, NOW())
            RETURNING *
          `);
          return result.rows[0] as PostData;
        },
        deletePost: async (postId: number) => {
          const db = await getDb();
          await db.execute(`DELETE FROM posts WHERE id = ${postId}`);
        },
      },
      
      renderTemplate: async (name: string, data: Record<string, unknown>) => {
        // 简单的模板渲染
        // 实际实现应该使用模板引擎
        return JSON.stringify(data);
      },
      renderReact: (component: unknown, props: Record<string, unknown>) => {
        // React组件渲染（SSR）
        return `<div data-plugin-component="${String(component)}">${JSON.stringify(props)}</div>`;
      },
      injectHTML: (selector: string, html: string) => {
        // 标记需要注入的HTML
        console.log(`[Plugin] 注入HTML到 ${selector}`);
      },
      
      showToast: (message: string, type: 'success' | 'error' | 'info') => {
        console.log(`[Plugin Toast ${type}] ${message}`);
      },
      showModal: (options: ModalOptions) => {
        console.log(`[Plugin Modal] ${options.title}`);
      },
      refreshUI: () => {
        console.log('[Plugin] 刷新UI');
      },
      
      registerEventHandler: (selector: string, event: string, handler: Function) => {
        console.log(`[Plugin] 注册事件 ${event} on ${selector}`);
      },
      
      callApi: async (apiName: string, params?: unknown) => {
        return this.callApi(plugin.slug, apiName, params, context);
      },
      callPluginApi: async (targetPluginSlug: string, apiName: string, params?: unknown) => {
        return this.callApi(targetPluginSlug, apiName, params, context);
      },
      
      hasPermission: (permission: PluginPermissionLevel) => {
        return plugin.permissions.includes(permission);
      },
      
      state: plugin.state,
      
      log: (level: 'info' | 'warn' | 'error' | 'debug', message: string, data?: unknown) => {
        this.logPluginMessage(pluginId, level, message, data);
      },
    };

    return context;
  }

  /**
   * 记录插件日志
   */
  private async logPluginMessage(
    pluginId: number,
    level: 'info' | 'warn' | 'error' | 'debug',
    message: string,
    data?: unknown
  ): Promise<void> {
    try {
      const db = await getDb();
      await db.execute(`
        INSERT INTO plugin_logs (plugin_id, level, message, data, created_at)
        VALUES (${pluginId}, '${level}', '${message.replace(/'/g, "''")}', ${data ? `'${JSON.stringify(data)}'` : 'NULL'}, NOW())
      `);
    } catch (error) {
      console.error('[PluginEngine] 记录日志失败:', error);
    }
  }

  /**
   * 记录插件错误
   */
  private async logPluginError(pluginId: number, hookType: string, error: unknown): Promise<void> {
    await this.logPluginMessage(pluginId, 'error', `钩子 ${hookType} 执行失败`, {
      hookType,
      error: String(error),
    });
  }

  /**
   * 获取已加载的插件列表
   */
  getLoadedPlugins(): Map<number, LoadedPlugin> {
    return this.loadedPlugins;
  }

  /**
   * 获取已注册的钩子
   */
  getRegisteredHooks(): Map<HookType, RegisteredHook[]> {
    return this.registeredHooks;
  }

  /**
   * 获取已注册的API
   */
  getRegisteredApis(): Map<string, RegisteredApi> {
    return this.registeredApis;
  }

  /**
   * 卸载插件
   */
  async unloadPlugin(pluginId: number): Promise<void> {
    const plugin = this.loadedPlugins.get(pluginId);
    if (!plugin) return;

    // 移除钩子注册
    for (const [hookType, hooks] of this.registeredHooks) {
      const filtered = hooks.filter(h => h.pluginId !== pluginId);
      if (filtered.length === 0) {
        this.registeredHooks.delete(hookType);
      } else {
        this.registeredHooks.set(hookType, filtered);
      }
    }

    // 移除API注册
    for (const [fullName, api] of this.registeredApis) {
      if (api.pluginId === pluginId) {
        this.registeredApis.delete(fullName);
      }
    }

    // 移除已加载的插件
    this.loadedPlugins.delete(pluginId);

    console.log(`[PluginEngine] 插件 ${plugin.slug} 已卸载`);
  }

  /**
   * 重新加载插件
   */
  async reloadPlugin(plugin: Plugin & { code_main: string; code_config: PluginConfig }): Promise<void> {
    await this.unloadPlugin(plugin.id);
    await this.loadPlugin(plugin);
  }
}

// 导出单例
export const pluginEngine = PluginEngine.getInstance();

// 导出辅助函数
export async function initializePlugins(): Promise<void> {
  await pluginEngine.initialize();
}

export async function executeHook<T extends HookContext>(
  hookType: HookType,
  context: T
): Promise<T> {
  return pluginEngine.executeHook(hookType, context);
}

export async function callPluginApi(
  pluginSlug: string,
  apiName: string,
  params?: unknown,
  context?: Partial<PluginContext>
): Promise<unknown> {
  return pluginEngine.callApi(pluginSlug, apiName, params, context || {});
}
