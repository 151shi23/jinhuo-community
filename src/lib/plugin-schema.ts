/**
 * 插件系统 - 数据库Schema定义
 * 
 * 核心表：
 * - plugins: 插件主表
 * - plugin_versions: 插件版本历史
 * - plugin_purchases: 购买记录
 * - plugin_reviews: 插件评价
 * - plugin_apis: 插件API注册表
 * - plugin_hooks: 插件钩子注册表
 * - plugin_permissions: 插件权限申请
 * - plugin_logs: 插件运行日志
 */

// ==================== 插件状态 ====================

/** 插件审核状态 */
export type PluginStatus = 
  | 'draft'      // 草稿
  | 'pending'    // 待审核
  | 'approved'   // 已通过
  | 'rejected'   // 已拒绝
  | 'taken_down' // 已下架
  | 'banned';    // 已封禁

/** 插件类型 */
export type PluginType = 
  | 'free'    // 免费插件
  | 'paid';   // 付费插件

/** 插件分类 */
export type PluginCategory = 
  | 'ui'           // 界面增强
  | 'feature'      // 功能扩展
  | 'integration'  // 第三方集成
  | 'theme'        // 主题皮肤
  | 'security'     // 安全增强
  | 'social'       // 社交互动
  | 'media'        // 多媒体
  | 'admin'        // 管理工具
  | 'analytics'    // 数据分析
  | 'other';       // 其他

/** 插件权限级别 */
export type PluginPermissionLevel =
  | 'read'         // 只读：读取公开数据
  | 'write'        // 写入：创建/修改内容
  | 'moderate'     // 管理：审核/删除内容
  | 'admin'        // 管理：用户管理
  | 'system';      // 系统：完全控制

/** 钩子类型 */
export type HookType =
  // 前端钩子
  | 'page:beforeRender'      // 页面渲染前
  | 'page:afterRender'       // 页面渲染后
  | 'post:beforeCreate'      // 发帖前
  | 'post:afterCreate'       // 发帖后
  | 'post:beforeUpdate'      // 更新帖子前
  | 'post:afterUpdate'       // 更新帖子后
  | 'post:beforeDelete'      // 删除帖子前
  | 'post:afterDelete'       // 删除帖子后
  | 'post:renderContent'     // 渲染帖子内容
  | 'post:renderHeader'      // 渲染帖子头部
  | 'post:renderFooter'      // 渲染帖子底部
  | 'post:renderSidebar'     // 渲染帖子侧边栏
  | 'comment:beforeCreate'   // 评论前
  | 'comment:afterCreate'    // 评论后
  | 'comment:render'         // 渲染评论
  | 'user:beforeLogin'       // 登录前
  | 'user:afterLogin'        // 登录后
  | 'user:beforeRegister'    // 注册前
  | 'user:afterRegister'     // 注册后
  | 'user:renderProfile'     // 渲染用户主页
  | 'channel:beforeCreate'   // 创建频道前
  | 'channel:afterCreate'    // 创建频道后
  | 'channel:renderHeader'   // 渲染频道头部
  | 'channel:renderSidebar'  // 渲染频道侧边栏
  | 'navigation:render'      // 渲染导航栏
  | 'sidebar:render'         // 渲染侧边栏
  | 'footer:render'          // 渲染页脚
  | 'modal:render'           // 渲染模态框
  | 'button:render'          // 渲染按钮（可在任意位置注入按钮）
  // 后端钩子
  | 'api:beforeRequest'      // API请求前
  | 'api:afterRequest'       // API请求后
  | 'api:customRoute'        // 自定义API路由
  | 'db:beforeQuery'         // 数据库查询前
  | 'db:afterQuery'          // 数据库查询后
  | 'middleware:custom'      // 自定义中间件
  // 事件钩子
  | 'event:onUserBan'        // 用户被封禁
  | 'event:onUserUnban'      // 用户解封
  | 'event:onPostLike'       // 帖子被点赞
  | 'event:onPostReport'     // 帖子被举报
  | 'event:onPointChange'    // 积分变动
  | 'event:onPurchase'       // 购买发生
  | 'event:custom';          // 自定义事件

// ==================== 接口定义 ====================

/** 插件主信息 */
export interface Plugin {
  id: number;
  slug: string;              // 唯一标识符，如 'daily-sign-in'
  name: string;              // 显示名称
  description: string;       // 简短描述
  long_description?: string; // 详细描述（支持Markdown）
  author_id: number;         // 作者用户ID
  category: PluginCategory;  // 分类
  type: PluginType;          // 免费或付费
  price: number;             // 价格（🔥币），免费插件为0
  icon_url?: string;         // 插件图标URL
  cover_url?: string;        // 封面图URL
  screenshots?: string[];    // 截图URL列表
  version: string;           // 当前版本号
  min_app_version?: string;  // 最低论坛版本要求
  status: PluginStatus;      // 审核状态
  download_count: number;    // 下载数
  purchase_count: number;    // 购买数
  rating_avg: number;        // 平均评分
  rating_count: number;      // 评分人数
  permissions: PluginPermissionLevel[]; // 申请的权限
  hooks: HookType[];         // 使用的钩子
  tags: string[];            // 标签
  homepage_url?: string;     // 主页链接
  repository_url?: string;   // 代码仓库链接
  support_url?: string;      // 支持链接
  created_at: Date;
  updated_at: Date;
  published_at?: Date;       // 上架时间
}

/** 插件版本 */
export interface PluginVersion {
  id: number;
  plugin_id: number;
  version: string;           // 版本号
  changelog?: string;        // 更新日志
  code_main: string;         // 主代码文件（TS/JS）
  code_html?: string;        // HTML模板
  code_css?: string;         // 自定义CSS
  code_config: PluginConfig; // 插件配置
  file_assets?: Record<string, string>; // 资源文件 {filename: content}
  status: PluginStatus;      // 版本状态
  created_at: Date;
  reviewed_at?: Date;
  reviewed_by?: number;      // 审核人ID
  review_note?: string;      // 审核备注
}

/** 插件配置 */
export interface PluginConfig {
  // 基本信息
  id: string;                // 插件ID
  name: string;              // 插件名称
  version: string;           // 版本号
  description: string;       // 描述
  author: string;            // 作者
  minAppVersion?: string;    // 最低论坛版本
  
  // 权限和钩子
  permissions: PluginPermissionLevel[];
  hooks: HookType[];
  
  // API导出
  apis?: PluginApiExport[];
  
  // 配置项
  settings?: PluginSetting[];
  
  // 依赖
  dependencies?: string[];   // 依赖的其他插件ID
  
  // 前端入口
  entry?: {
    main: string;            // 主入口文件
    html?: string;           // HTML入口
    css?: string;            // CSS入口
  };
}

/** 插件API导出 */
export interface PluginApiExport {
  name: string;              // API名称
  description?: string;      // 描述
  params?: {                 // 参数定义
    name: string;
    type: string;
    required?: boolean;
    description?: string;
  }[];
  returnType?: string;       // 返回类型
}

/** 插件设置项 */
export interface PluginSetting {
  key: string;               // 设置项键名
  type: 'text' | 'number' | 'boolean' | 'select' | 'color' | 'json';
  label: string;             // 显示名称
  description?: string;      // 描述
  default?: unknown;         // 默认值
  options?: {                // select类型的选项
    label: string;
    value: string | number;
  }[];
  validation?: {             // 验证规则
    min?: number;
    max?: number;
    pattern?: string;
    message?: string;
  };
}

/** 购买记录 */
export interface PluginPurchase {
  id: number;
  plugin_id: number;
  user_id: number;
  price: number;             // 购买时的价格
  author_earning: number;    // 作者收入（扣除10%后）
  platform_fee: number;      // 平台抽成（10%）
  purchased_at: Date;
  refunded_at?: Date;        // 退款时间
}

/** 插件评价 */
export interface PluginReview {
  id: number;
  plugin_id: number;
  user_id: number;
  rating: number;            // 1-5星
  content?: string;          // 评价内容
  created_at: Date;
  updated_at: Date;
}

/** 插件API注册 */
export interface PluginApiRegistry {
  id: number;
  plugin_id: number;
  api_name: string;          // API名称，如 'dailySignIn.getStatus'
  description?: string;
  is_public: boolean;        // 是否公开给其他插件调用
  call_count: number;        // 调用次数
  created_at: Date;
}

/** 插件钩子注册 */
export interface PluginHookRegistry {
  id: number;
  plugin_id: number;
  hook_type: HookType;
  priority: number;          // 执行优先级，数字越小越先执行
  is_active: boolean;        // 是否启用
  created_at: Date;
}

/** 插件权限申请 */
export interface PluginPermissionRequest {
  id: number;
  plugin_id: number;
  permission: PluginPermissionLevel;
  reason: string;            // 申请理由
  status: 'pending' | 'approved' | 'rejected';
  reviewed_by?: number;
  reviewed_at?: Date;
  created_at: Date;
}

/** 插件运行日志 */
export interface PluginLog {
  id: number;
  plugin_id: number;
  level: 'info' | 'warn' | 'error' | 'debug';
  message: string;
  data?: Record<string, unknown>;
  created_at: Date;
}

/** 用户安装的插件 */
export interface UserInstalledPlugin {
  id: number;
  user_id: number;
  plugin_id: number;
  version: string;           // 安装的版本
  settings?: Record<string, unknown>; // 用户自定义设置
  is_enabled: boolean;       // 是否启用
  installed_at: Date;
  updated_at: Date;
}

// ==================== 创建表的SQL ====================

export const CREATE_PLUGINS_TABLE = `
CREATE TABLE IF NOT EXISTS plugins (
  id SERIAL PRIMARY KEY,
  slug VARCHAR(100) NOT NULL UNIQUE,
  name VARCHAR(200) NOT NULL,
  description TEXT NOT NULL,
  long_description TEXT,
  author_id INTEGER NOT NULL,
  category VARCHAR(50) NOT NULL DEFAULT 'other',
  type VARCHAR(20) NOT NULL DEFAULT 'free',
  price INTEGER NOT NULL DEFAULT 0,
  icon_url VARCHAR(500),
  cover_url VARCHAR(500),
  screenshots JSONB,
  version VARCHAR(20) NOT NULL DEFAULT '1.0.0',
  min_app_version VARCHAR(20),
  status VARCHAR(20) NOT NULL DEFAULT 'draft',
  download_count INTEGER DEFAULT 0,
  purchase_count INTEGER DEFAULT 0,
  rating_avg DECIMAL(3,2) DEFAULT 0,
  rating_count INTEGER DEFAULT 0,
  permissions JSONB DEFAULT '[]',
  hooks JSONB DEFAULT '[]',
  tags JSONB DEFAULT '[]',
  homepage_url VARCHAR(500),
  repository_url VARCHAR(500),
  support_url VARCHAR(500),
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  published_at TIMESTAMP
);
`;

export const CREATE_PLUGIN_VERSIONS_TABLE = `
CREATE TABLE IF NOT EXISTS plugin_versions (
  id SERIAL PRIMARY KEY,
  plugin_id INTEGER NOT NULL,
  version VARCHAR(20) NOT NULL,
  changelog TEXT,
  code_main TEXT,
  code_html TEXT,
  code_css TEXT,
  code_config JSONB,
  file_assets JSONB,
  status VARCHAR(20) NOT NULL DEFAULT 'draft',
  created_at TIMESTAMP DEFAULT NOW(),
  reviewed_at TIMESTAMP,
  reviewed_by INTEGER,
  review_note TEXT,
  UNIQUE(plugin_id, version)
);
`;

export const CREATE_PLUGIN_PURCHASES_TABLE = `
CREATE TABLE IF NOT EXISTS plugin_purchases (
  id SERIAL PRIMARY KEY,
  plugin_id INTEGER NOT NULL,
  user_id INTEGER NOT NULL,
  price INTEGER NOT NULL,
  author_earning INTEGER NOT NULL,
  platform_fee INTEGER NOT NULL,
  purchased_at TIMESTAMP DEFAULT NOW(),
  refunded_at TIMESTAMP,
  UNIQUE(plugin_id, user_id)
);
`;

export const CREATE_PLUGIN_REVIEWS_TABLE = `
CREATE TABLE IF NOT EXISTS plugin_reviews (
  id SERIAL PRIMARY KEY,
  plugin_id INTEGER NOT NULL,
  user_id INTEGER NOT NULL,
  rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
  content TEXT,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  UNIQUE(plugin_id, user_id)
);
`;

export const CREATE_PLUGIN_APIS_TABLE = `
CREATE TABLE IF NOT EXISTS plugin_apis (
  id SERIAL PRIMARY KEY,
  plugin_id INTEGER NOT NULL,
  api_name VARCHAR(200) NOT NULL,
  description TEXT,
  is_public BOOLEAN DEFAULT TRUE,
  call_count INTEGER DEFAULT 0,
  created_at TIMESTAMP DEFAULT NOW(),
  UNIQUE(plugin_id, api_name)
);
`;

export const CREATE_PLUGIN_HOOKS_TABLE = `
CREATE TABLE IF NOT EXISTS plugin_hooks (
  id SERIAL PRIMARY KEY,
  plugin_id INTEGER NOT NULL,
  hook_type VARCHAR(100) NOT NULL,
  priority INTEGER DEFAULT 100,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT NOW()
);
`;

export const CREATE_PLUGIN_PERMISSIONS_TABLE = `
CREATE TABLE IF NOT EXISTS plugin_permissions (
  id SERIAL PRIMARY KEY,
  plugin_id INTEGER NOT NULL,
  permission VARCHAR(50) NOT NULL,
  reason TEXT NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'pending',
  reviewed_by INTEGER,
  reviewed_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT NOW(),
  UNIQUE(plugin_id, permission)
);
`;

export const CREATE_PLUGIN_LOGS_TABLE = `
CREATE TABLE IF NOT EXISTS plugin_logs (
  id SERIAL PRIMARY KEY,
  plugin_id INTEGER NOT NULL,
  level VARCHAR(20) NOT NULL,
  message TEXT NOT NULL,
  data JSONB,
  created_at TIMESTAMP DEFAULT NOW()
);
`;

export const CREATE_USER_INSTALLED_PLUGINS_TABLE = `
CREATE TABLE IF NOT EXISTS user_installed_plugins (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL,
  plugin_id INTEGER NOT NULL,
  version VARCHAR(20) NOT NULL,
  settings JSONB DEFAULT '{}',
  is_enabled BOOLEAN DEFAULT TRUE,
  installed_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  UNIQUE(user_id, plugin_id)
);
`;

// 索引
export const CREATE_PLUGIN_INDEXES = `
CREATE INDEX IF NOT EXISTS idx_plugins_author ON plugins(author_id);
CREATE INDEX IF NOT EXISTS idx_plugins_status ON plugins(status);
CREATE INDEX IF NOT EXISTS idx_plugins_category ON plugins(category);
CREATE INDEX IF NOT EXISTS idx_plugins_type ON plugins(type);
CREATE INDEX IF NOT EXISTS idx_plugins_slug ON plugins(slug);

CREATE INDEX IF NOT EXISTS idx_plugin_versions_plugin ON plugin_versions(plugin_id);
CREATE INDEX IF NOT EXISTS idx_plugin_versions_status ON plugin_versions(status);

CREATE INDEX IF NOT EXISTS idx_plugin_purchases_plugin ON plugin_purchases(plugin_id);
CREATE INDEX IF NOT EXISTS idx_plugin_purchases_user ON plugin_purchases(user_id);
CREATE INDEX IF NOT EXISTS idx_plugin_purchases_author ON plugin_purchases(plugin_id);

CREATE INDEX IF NOT EXISTS idx_plugin_reviews_plugin ON plugin_reviews(plugin_id);
CREATE INDEX IF NOT EXISTS idx_plugin_reviews_user ON plugin_reviews(user_id);

CREATE INDEX IF NOT EXISTS idx_plugin_apis_plugin ON plugin_apis(plugin_id);
CREATE INDEX IF NOT EXISTS idx_plugin_apis_name ON plugin_apis(api_name);

CREATE INDEX IF NOT EXISTS idx_plugin_hooks_plugin ON plugin_hooks(plugin_id);
CREATE INDEX IF NOT EXISTS idx_plugin_hooks_type ON plugin_hooks(hook_type);

CREATE INDEX IF NOT EXISTS idx_plugin_logs_plugin ON plugin_logs(plugin_id);
CREATE INDEX IF NOT EXISTS idx_plugin_logs_level ON plugin_logs(level);
CREATE INDEX IF NOT EXISTS idx_plugin_logs_created ON plugin_logs(created_at);

CREATE INDEX IF NOT EXISTS idx_user_installed_plugins_user ON user_installed_plugins(user_id);
CREATE INDEX IF NOT EXISTS idx_user_installed_plugins_plugin ON user_installed_plugins(plugin_id);
`;
