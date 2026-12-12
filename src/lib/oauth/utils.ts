/**
 * OAuth 表初始化工具
 * 确保 oauth_apps / pending_authorizations / oauth_bindings / oauth_binding_display 表存在
 */

export async function ensureOAuthTables(db: any) {
  await db.execute(`
    CREATE TABLE IF NOT EXISTS oauth_apps (
      id SERIAL PRIMARY KEY,
      app_name VARCHAR(128) NOT NULL,
      app_key VARCHAR(64) UNIQUE NOT NULL,
      app_secret VARCHAR(256) NOT NULL,
      app_url VARCHAR(256),
      redirect_uri VARCHAR(512),
      description TEXT,
      icon_url VARCHAR(512),
      permissions JSONB DEFAULT '["profile"]',
      display_config JSONB DEFAULT '{}',
      is_active BOOLEAN DEFAULT true,
      created_by INTEGER,
      created_at TIMESTAMP DEFAULT NOW(),
      updated_at TIMESTAMP DEFAULT NOW()
    )
  `);

  // 兼容已有表：若缺少列则自动添加
  try { await db.execute(`ALTER TABLE oauth_apps ADD COLUMN IF NOT EXISTS redirect_uri VARCHAR(512)`); } catch {}
  try { await db.execute(`ALTER TABLE oauth_apps ADD COLUMN IF NOT EXISTS icon_url VARCHAR(512)`); } catch {}
  try { await db.execute(`ALTER TABLE oauth_apps ADD COLUMN IF NOT EXISTS display_config JSONB DEFAULT '{}'`); } catch {}

  await db.execute(`
    CREATE TABLE IF NOT EXISTS pending_authorizations (
      id SERIAL PRIMARY KEY,
      code VARCHAR(64) UNIQUE NOT NULL,
      user_id INTEGER NOT NULL,
      app_key VARCHAR(64) NOT NULL,
      permissions JSONB DEFAULT '["profile"]',
      status VARCHAR(16) DEFAULT 'pending',
      redirect_uri VARCHAR(512),
      state VARCHAR(128),
      expires_at TIMESTAMP NOT NULL,
      created_at TIMESTAMP DEFAULT NOW()
    )
  `);

  try { await db.execute(`ALTER TABLE pending_authorizations ADD COLUMN IF NOT EXISTS redirect_uri VARCHAR(512)`); } catch {}
  try { await db.execute(`ALTER TABLE pending_authorizations ADD COLUMN IF NOT EXISTS state VARCHAR(128)`); } catch {}
  try { await db.execute(`ALTER TABLE pending_authorizations ALTER COLUMN code TYPE VARCHAR(64)`); } catch {}

  await db.execute(`
    CREATE TABLE IF NOT EXISTS oauth_bindings (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL,
      app_key VARCHAR(64) NOT NULL,
      access_token VARCHAR(128) UNIQUE NOT NULL,
      permissions JSONB DEFAULT '["profile"]',
      is_active BOOLEAN DEFAULT true,
      last_used_at TIMESTAMP,
      created_at TIMESTAMP DEFAULT NOW(),
      UNIQUE(user_id, app_key)
    )
  `);

  // 绑定展示数据表
  await db.execute(`
    CREATE TABLE IF NOT EXISTS oauth_binding_display (
      id SERIAL PRIMARY KEY,
      binding_id INTEGER NOT NULL REFERENCES oauth_bindings(id) ON DELETE CASCADE,
      display_data JSONB NOT NULL DEFAULT '{}',
      display_layout VARCHAR(16) DEFAULT 'compact',
      is_active BOOLEAN DEFAULT true,
      created_at TIMESTAMP DEFAULT NOW(),
      updated_at TIMESTAMP DEFAULT NOW(),
      UNIQUE(binding_id)
    )
  `);
  try { await db.execute(`ALTER TABLE oauth_binding_display ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT true`); } catch {}
}

/** 生成随机 App Key */
export function generateAppKey(): string {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  const prefix = 'ak_';
  let key = prefix;
  for (let i = 0; i < 24; i++) {
    key += chars[Math.floor(Math.random() * chars.length)];
  }
  return key;
}

/** 生成随机 App Secret */
export function generateAppSecret(): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let secret = 'sk_';
  for (let i = 0; i < 32; i++) {
    secret += chars[Math.floor(Math.random() * chars.length)];
  }
  return secret;
}

/** 生成6位绑定码（手动输入流程使用） */
export function generateBindingCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

/** 生成长授权码（重定向流程使用，一次性 code 换 token） */
export function generateAuthCode(): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  let code = 'ac_';
  for (let i = 0; i < 32; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

/** 生成 Access Token */
export function generateAccessToken(): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let token = 'tk_';
  for (let i = 0; i < 32; i++) {
    token += chars[Math.floor(Math.random() * chars.length)];
  }
  return token;
}

/** 简单哈希（用于 app_secret 存储） */
export function hashSecret(secret: string): string {
  return Buffer.from(secret + ':oauth_secret_salt').toString('base64');
}

/** 验证 Secret */
export function verifySecret(secret: string, hash: string): boolean {
  return Buffer.from(secret + ':oauth_secret_salt').toString('base64') === hash;
}

/** OAuth 权限定义 */
export const OAUTH_PERMISSIONS: Record<string, { label: string; description: string; fields: string[] }> = {
  profile: {
    label: '基本资料',
    description: '用户名、头像、注册时间',
    fields: ['id', 'username', 'avatar', 'joinedAt'],
  },
  fire_coins: {
    label: '火币余额',
    description: '查看火币余额',
    fields: ['fireCoins'],
  },
  contribution: {
    label: '贡献值',
    description: '查看贡献值',
    fields: ['contributionPoints'],
  },
  forum_stats: {
    label: '论坛数据',
    description: '查看帖子数/粉丝数等',
    fields: ['postCount', 'followers', 'following'],
  },
};

/** 展示组件 Schema 类型定义 */
export const DISPLAY_COMPONENT_TYPES = [
  'image', 'chat', 'link', 'badge', 'description', 'divider', 'group',
] as const;

export type DisplayComponentType = typeof DISPLAY_COMPONENT_TYPES[number];

export const DISPLAY_LAYOUT_TYPES = ['compact', 'full', 'list'] as const;
export type DisplayLayoutType = typeof DISPLAY_LAYOUT_TYPES[number];

/** 校验 display_data 结构是否合法 */
export function validateDisplayData(data: unknown): { valid: boolean; error?: string } {
  if (data === null || data === undefined) return { valid: true }; // 允许空
  if (typeof data !== 'object' || Array.isArray(data)) {
    return { valid: false, error: 'display_data 必须是对象' };
  }

  const obj = data as Record<string, unknown>;

  // 校验 layout
  if (obj.layout !== undefined && !DISPLAY_LAYOUT_TYPES.includes(obj.layout as DisplayLayoutType)) {
    return { valid: false, error: `layout 只能是 ${DISPLAY_LAYOUT_TYPES.join('/')}` };
  }

  // 校验 components
  if (obj.components !== undefined) {
    if (!Array.isArray(obj.components)) {
      return { valid: false, error: 'components 必须是数组' };
    }
    if (obj.components.length > 8) {
      return { valid: false, error: 'components 最多 8 个' };
    }
    for (let i = 0; i < obj.components.length; i++) {
      const comp = obj.components[i] as Record<string, unknown>;
      if (!comp || typeof comp !== 'object') {
        return { valid: false, error: `components[${i}] 必须是对象` };
      }
      if (!DISPLAY_COMPONENT_TYPES.includes(comp.type as DisplayComponentType)) {
        return { valid: false, error: `components[${i}].type 不支持: ${comp.type}，允许: ${DISPLAY_COMPONENT_TYPES.join(',')}` };
      }
      // 安全校验 URL
      if (comp.url && typeof comp.url === 'string') {
        const url = (comp.url as string).toLowerCase();
        if (url.startsWith('javascript:') || url.startsWith('data:')) {
          return { valid: false, error: `components[${i}].url 不允许 javascript:/data: 协议` };
        }
      }
      // 递归校验 group 的 items
      if (comp.type === 'group' && Array.isArray(comp.items)) {
        for (let j = 0; j < comp.items.length; j++) {
          const item = comp.items[j] as Record<string, unknown>;
          if (!item || typeof item !== 'object' || !DISPLAY_COMPONENT_TYPES.includes(item.type as DisplayComponentType)) {
            return { valid: false, error: `components[${i}].items[${j}] 类型无效` };
          }
          if (item.url && typeof item.url === 'string') {
            const u = (item.url as string).toLowerCase();
            if (u.startsWith('javascript:') || u.startsWith('data:')) {
              return { valid: false, error: `components[${i}].items[${j}].url 不允许的危险协议` };
            }
          }
        }
      }
    }
  }

  // 总大小检查（8KB）
  const size = JSON.stringify(data).length;
  if (size > 8192) {
    return { valid: false, error: 'display_data 总大小不能超过 8KB' };
  }

  return { valid: true };
}
