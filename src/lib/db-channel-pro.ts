/**
 * 频道por数据库表初始化
 * 包含频道、成员、商店、群聊等所有相关表
 */

import { getDb } from 'coze-coding-dev-sdk';

// 确保所有频道por相关表存在
export async function ensureChannelProTables() {
  const db = await getDb();

  // 辅助函数：添加列（如果不存在）
  const addColumnIfNotExists = async (tableName: string, columnName: string, columnDef: string) => {
    try {
      const checkResult = await db.execute(`
        SELECT column_name FROM information_schema.columns 
        WHERE table_name = '${tableName}' AND column_name = '${columnName}'
      `);
      if (!checkResult.rows || checkResult.rows.length === 0) {
        await db.execute(`ALTER TABLE ${tableName} ADD COLUMN ${columnName} ${columnDef}`);
      }
    } catch (e) {
      // 忽略错误
    }
  };

  // 1. 频道基础信息表
  await db.execute(`
    CREATE TABLE IF NOT EXISTS channel_pro (
      id SERIAL PRIMARY KEY,
      owner_id INTEGER NOT NULL,
      name VARCHAR(50) NOT NULL,
      description TEXT,
      logo_url VARCHAR(500),
      background_url VARCHAR(500),
      version VARCHAR(20) DEFAULT 'standard',  -- standard / pro_max
      is_active BOOLEAN DEFAULT true,
      is_paused BOOLEAN DEFAULT false,  -- 是否暂停新成员加入
      member_count INTEGER DEFAULT 0,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      expired_at TIMESTAMP,  -- 频道到期时间
      pro_max_expired_at TIMESTAMP  -- PRO MAX版本到期时间
    )
  `);

  // 2. 频道设置表
  await db.execute(`
    CREATE TABLE IF NOT EXISTS channel_pro_settings (
      id SERIAL PRIMARY KEY,
      channel_id INTEGER NOT NULL UNIQUE,
      entry_mode VARCHAR(20) DEFAULT 'free',  -- free / permanent / monthly
      entry_price INTEGER DEFAULT 0,  -- 入场价格（🔥币）
      member_price INTEGER DEFAULT 0,  -- 会员价格（🔥币）/月
      member_can_voice BOOLEAN DEFAULT true,  -- 会员是否可发语音
      member_badge_name VARCHAR(20) DEFAULT 'VIP',  -- 会员标识名称
      member_badge_color VARCHAR(20) DEFAULT '#111111',  -- 会员标识颜色
      read_receipt_mode VARCHAR(20) DEFAULT 'off',  -- off / all / member_only
      default_chat_interval INTEGER DEFAULT 0,  -- 默认发言间隔（秒），0为无限制
      member_chat_interval INTEGER DEFAULT 0,  -- 会员发言间隔
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // 3. 全局设置表（管理员配置）
  await db.execute(`
    CREATE TABLE IF NOT EXISTS channel_pro_global_settings (
      id INTEGER PRIMARY KEY DEFAULT 1,
      create_price INTEGER DEFAULT 55,  -- 创建频道费用
      default_monthly_price INTEGER DEFAULT 35,  -- 默认月费
      pro_max_price INTEGER DEFAULT 100,  -- PRO MAX升级费用/月
      entry_fee_rate INTEGER DEFAULT 10,  -- 入场费手续费比例（%）
      member_fee_rate INTEGER DEFAULT 10,  -- 会员费手续费比例（%）
      shop_fee_rate INTEGER DEFAULT 15,  -- 商店手续费比例（%）
      max_members_standard INTEGER DEFAULT 500,  -- 普通版成员上限
      max_members_pro_max INTEGER DEFAULT 0,  -- PRO MAX成员上限（0为无限）
      max_admins_standard INTEGER DEFAULT 5,  -- 普通版管理员上限
      max_admins_pro_max INTEGER DEFAULT 0,  -- PRO MAX管理员上限
      max_boards_standard INTEGER DEFAULT 10,  -- 普通版板块上限
      max_boards_pro_max INTEGER DEFAULT 0,
      max_chats_standard INTEGER DEFAULT 5,  -- 普通版群聊上限
      max_chats_pro_max INTEGER DEFAULT 0,
      max_products_standard INTEGER DEFAULT 20,  -- 普通版商品上限
      max_products_pro_max INTEGER DEFAULT 0,
      max_blacklist_standard INTEGER DEFAULT 500,  -- 普通版黑名单上限
      max_blacklist_pro_max INTEGER DEFAULT 0,
      max_invite_codes_standard INTEGER DEFAULT 50,  -- 普通版邀请码上限
      max_invite_codes_pro_max INTEGER DEFAULT 0,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT single_row CHECK (id = 1)
    )
  `);

  // 插入默认全局设置
  await db.execute(`
    INSERT INTO channel_pro_global_settings (id)
    VALUES (1)
    ON CONFLICT (id) DO NOTHING
  `);

  // 4. 频道管理员表
  await db.execute(`
    CREATE TABLE IF NOT EXISTS channel_pro_admins (
      id SERIAL PRIMARY KEY,
      channel_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      role VARCHAR(20) DEFAULT 'admin',  -- super_admin / admin
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(channel_id, user_id)
    )
  `);

  // 5. 频道成员表
  await db.execute(`
    CREATE TABLE IF NOT EXISTS channel_pro_members (
      id SERIAL PRIMARY KEY,
      channel_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      nickname VARCHAR(50),  -- 频道内昵称
      is_member BOOLEAN DEFAULT true,  -- 是否为付费会员
      member_tier_id INTEGER,  -- 会员等级ID
      member_expired_at TIMESTAMP,  -- 会员到期时间
      joined_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      last_active_at TIMESTAMP,
      role VARCHAR(20) DEFAULT 'member',  -- 成员角色
      member_level INTEGER DEFAULT 0,  -- 会员等级
      member_tier_name VARCHAR(50),  -- 会员等级名称
      member_badge VARCHAR(50),  -- 会员徽章
      discount_rate INTEGER DEFAULT 0,  -- 折扣率
      UNIQUE(channel_id, user_id)
    )
  `);
  
  // 确保成员表新列存在
  await addColumnIfNotExists('channel_pro_members', 'role', "VARCHAR(20) DEFAULT 'member'");
  await addColumnIfNotExists('channel_pro_members', 'member_level', 'INTEGER DEFAULT 0');
  await addColumnIfNotExists('channel_pro_members', 'member_tier_name', 'VARCHAR(50)');
  await addColumnIfNotExists('channel_pro_members', 'member_badge', 'VARCHAR(50)');
  await addColumnIfNotExists('channel_pro_members', 'discount_rate', 'INTEGER DEFAULT 0');

  // 6. 会员等级配置表
  await db.execute(`
    CREATE TABLE IF NOT EXISTS channel_pro_member_tiers (
      id SERIAL PRIMARY KEY,
      channel_id INTEGER NOT NULL,
      name VARCHAR(50) NOT NULL,
      tier_level INTEGER DEFAULT 1,
      price INTEGER DEFAULT 0,
      original_price INTEGER DEFAULT 0,
      duration_type VARCHAR(20) DEFAULT 'monthly',
      badge_icon VARCHAR(20),
      badge_color VARCHAR(20),
      can_voice BOOLEAN DEFAULT true,
      can_access_boards BOOLEAN DEFAULT true,
      can_access_chats BOOLEAN DEFAULT true,
      access_board_ids TEXT,
      access_chat_ids TEXT,
      discount_rate INTEGER DEFAULT 0,
      mute_immunity BOOLEAN DEFAULT false,
      priority_support BOOLEAN DEFAULT false,
      custom_title BOOLEAN DEFAULT false,
      is_active BOOLEAN DEFAULT true,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);
  
  // 确保member_tiers表新列存在（处理旧表升级）
  await addColumnIfNotExists('channel_pro_member_tiers', 'tier_level', 'INTEGER DEFAULT 1');
  await addColumnIfNotExists('channel_pro_member_tiers', 'original_price', 'INTEGER DEFAULT 0');
  await addColumnIfNotExists('channel_pro_member_tiers', 'duration_type', "VARCHAR(20) DEFAULT 'monthly'");
  await addColumnIfNotExists('channel_pro_member_tiers', 'can_access_boards', 'BOOLEAN DEFAULT true');
  await addColumnIfNotExists('channel_pro_member_tiers', 'can_access_chats', 'BOOLEAN DEFAULT true');
  await addColumnIfNotExists('channel_pro_member_tiers', 'discount_rate', 'INTEGER DEFAULT 0');
  await addColumnIfNotExists('channel_pro_member_tiers', 'mute_immunity', 'BOOLEAN DEFAULT false');
  await addColumnIfNotExists('channel_pro_member_tiers', 'priority_support', 'BOOLEAN DEFAULT false');
  await addColumnIfNotExists('channel_pro_member_tiers', 'custom_title', 'BOOLEAN DEFAULT false');
  await addColumnIfNotExists('channel_pro_member_tiers', 'is_active', 'BOOLEAN DEFAULT true');

  // 7. 黑名单表
  await db.execute(`
    CREATE TABLE IF NOT EXISTS channel_pro_blacklist (
      id SERIAL PRIMARY KEY,
      channel_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      reason TEXT,
      banned_by INTEGER NOT NULL,  -- 操作人ID
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(channel_id, user_id)
    )
  `);

  // 8. 邀请码表
  await db.execute(`
    CREATE TABLE IF NOT EXISTS channel_pro_invite_codes (
      id SERIAL PRIMARY KEY,
      channel_id INTEGER NOT NULL,
      code VARCHAR(20) NOT NULL UNIQUE,
      max_uses INTEGER DEFAULT 1,  -- 最大使用次数
      used_count INTEGER DEFAULT 0,  -- 已使用次数
      expired_at TIMESTAMP,  -- 过期时间
      created_by INTEGER NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // 9. 板块表
  await db.execute(`
    CREATE TABLE IF NOT EXISTS channel_pro_boards (
      id SERIAL PRIMARY KEY,
      channel_id INTEGER NOT NULL,
      parent_id INTEGER,  -- 父板块ID（子板块用）
      name VARCHAR(50) NOT NULL,
      description TEXT,
      icon VARCHAR(50),
      type VARCHAR(20) DEFAULT 'text',  -- text / announcement / qa
      is_member_only BOOLEAN DEFAULT false,
      chat_interval INTEGER DEFAULT 0,  -- 发言间隔
      order_index INTEGER DEFAULT 0,
      is_active BOOLEAN DEFAULT true,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // 10. 群聊表
  await db.execute(`
    CREATE TABLE IF NOT EXISTS channel_pro_chats (
      id SERIAL PRIMARY KEY,
      channel_id INTEGER NOT NULL,
      parent_id INTEGER,  -- 主群聊ID（子群聊用）
      name VARCHAR(50) NOT NULL,
      description TEXT,
      icon VARCHAR(50),
      is_member_only BOOLEAN DEFAULT false,
      chat_interval INTEGER DEFAULT 0,
      can_voice BOOLEAN DEFAULT true,  -- 是否允许语音
      voice_permission VARCHAR(20) DEFAULT 'member',  -- all / member / admin
      read_receipt_mode VARCHAR(20) DEFAULT 'off',  -- off / all / member_only
      order_index INTEGER DEFAULT 0,
      is_active BOOLEAN DEFAULT true,
      member_count INTEGER DEFAULT 0,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // 11. 群聊消息表
  await db.execute(`
    CREATE TABLE IF NOT EXISTS channel_pro_messages (
      id SERIAL PRIMARY KEY,
      chat_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      content TEXT,
      message_type VARCHAR(20) DEFAULT 'text',  -- text / image / voice / red_packet
      media_url VARCHAR(500),  -- 图片/语音URL
      red_packet_id INTEGER,  -- 红包ID
      reply_to INTEGER,  -- 回复的消息ID
      is_pinned BOOLEAN DEFAULT false,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // 12. 消息已读记录表
  await db.execute(`
    CREATE TABLE IF NOT EXISTS channel_pro_message_reads (
      id SERIAL PRIMARY KEY,
      message_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      read_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(message_id, user_id)
    )
  `);

  // 13. 商品表
  await db.execute(`
    CREATE TABLE IF NOT EXISTS channel_pro_shop_products (
      id SERIAL PRIMARY KEY,
      channel_id INTEGER NOT NULL,
      name VARCHAR(100) NOT NULL,
      description TEXT,
      type VARCHAR(20) NOT NULL,  -- card_key / image / link
      price INTEGER NOT NULL,  -- 价格（🔥币）
      stock INTEGER DEFAULT 0,
      sold_count INTEGER DEFAULT 0,
      cover_image VARCHAR(500),
      is_active BOOLEAN DEFAULT true,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // 14. 商品卡密库存表
  await db.execute(`
    CREATE TABLE IF NOT EXISTS channel_pro_product_keys (
      id SERIAL PRIMARY KEY,
      product_id INTEGER NOT NULL,
      card_key TEXT NOT NULL,  -- 卡密内容
      is_sold BOOLEAN DEFAULT false,
      sold_to INTEGER,  -- 购买者ID
      sold_at TIMESTAMP,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // 15. 商品图片库存表
  await db.execute(`
    CREATE TABLE IF NOT EXISTS channel_pro_product_images (
      id SERIAL PRIMARY KEY,
      product_id INTEGER NOT NULL,
      image_url VARCHAR(500) NOT NULL,
      is_sold BOOLEAN DEFAULT false,
      sold_to INTEGER,
      sold_at TIMESTAMP,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // 16. 商品链接库存表
  await db.execute(`
    CREATE TABLE IF NOT EXISTS channel_pro_product_links (
      id SERIAL PRIMARY KEY,
      product_id INTEGER NOT NULL,
      link_url TEXT NOT NULL,
      is_sold BOOLEAN DEFAULT false,
      sold_to INTEGER,
      sold_at TIMESTAMP,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // 17. 订单表
  await db.execute(`
    CREATE TABLE IF NOT EXISTS channel_pro_shop_orders (
      id SERIAL PRIMARY KEY,
      channel_id INTEGER NOT NULL,
      product_id INTEGER NOT NULL,
      buyer_id INTEGER NOT NULL,
      price INTEGER NOT NULL,
      fee_rate INTEGER DEFAULT 15,  -- 手续费比例
      fee_amount INTEGER,  -- 手续费金额
      seller_amount INTEGER,  -- 卖家所得
      status VARCHAR(20) DEFAULT 'pending',  -- pending / completed / refunded
      delivered_content TEXT,  -- 发货内容（卡密/图片URL/链接）
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      completed_at TIMESTAMP
    )
  `);

  // 18. 收益记录表
  await db.execute(`
    CREATE TABLE IF NOT EXISTS channel_pro_earnings (
      id SERIAL PRIMARY KEY,
      channel_id INTEGER NOT NULL,
      type VARCHAR(20) NOT NULL,  -- entry_fee / member_fee / shop_sale
      amount INTEGER NOT NULL,  -- 金额（扣手续费后）
      fee_amount INTEGER,  -- 手续费金额
      from_user_id INTEGER,  -- 来源用户
      order_id INTEGER,  -- 关联订单ID
      description TEXT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // 19. 频道认证表（先删除旧表，再创建新表）
  await db.execute(`DROP TABLE IF EXISTS channel_pro_certifications CASCADE`);
  await db.execute(`
    CREATE TABLE channel_pro_certifications (
      id SERIAL PRIMARY KEY,
      channel_id INTEGER NOT NULL UNIQUE,
      cert_type VARCHAR(50) NOT NULL,  -- 认证类型
      cert_icon VARCHAR(100),  -- 认证图标
      cert_text VARCHAR(50),  -- 认证文字
      certified_by INTEGER NOT NULL,  -- 认证人（管理员）
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // 20. 频道封禁表
  await db.execute(`
    CREATE TABLE IF NOT EXISTS channel_pro_bans (
      id SERIAL PRIMARY KEY,
      channel_id INTEGER NOT NULL UNIQUE,
      reason TEXT,
      banned_by INTEGER NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // 21. 红包表
  await db.execute(`
    CREATE TABLE IF NOT EXISTS channel_pro_red_packets (
      id SERIAL PRIMARY KEY,
      chat_id INTEGER NOT NULL,
      sender_id INTEGER NOT NULL,
      total_amount INTEGER NOT NULL,  -- 总金额
      count INTEGER NOT NULL,  -- 红包数量
      remain_count INTEGER,  -- 剩余数量
      remain_amount INTEGER,  -- 剩余金额
      message TEXT,  -- 祝福语
      expired_at TIMESTAMP,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // 21. 红包领取记录表
  await db.execute(`
    CREATE TABLE IF NOT EXISTS channel_pro_red_packet_claims (
      id SERIAL PRIMARY KEY,
      red_packet_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      amount INTEGER NOT NULL,
      claimed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(red_packet_id, user_id)
    )
  `);

  // 创建索引
  await db.execute(`CREATE INDEX IF NOT EXISTS idx_channel_pro_owner ON channel_pro(owner_id)`);
  await db.execute(`CREATE INDEX IF NOT EXISTS idx_channel_pro_members_channel ON channel_pro_members(channel_id)`);
  await db.execute(`CREATE INDEX IF NOT EXISTS idx_channel_pro_members_user ON channel_pro_members(user_id)`);
  await db.execute(`CREATE INDEX IF NOT EXISTS idx_channel_pro_messages_chat ON channel_pro_messages(chat_id)`);
  await db.execute(`CREATE INDEX IF NOT EXISTS idx_channel_pro_products_channel ON channel_pro_shop_products(channel_id)`);

  // 修复外键约束（某些旧表可能有错误的外键）
  await fixForeignKeyConstraints(db);

  console.log('[ChannelPro] 数据库表初始化完成');
}

// 修复外键约束
async function fixForeignKeyConstraints(db: any) {
  try {
    // 修复 channel_pro_certifications 表的外键
    const certConstraints = await db.execute(`
      SELECT conname, confrelid::regclass as ref_table
      FROM pg_constraint 
      WHERE contype = 'f' 
      AND conrelid = 'channel_pro_certifications'::regclass
    `);
    
    for (const row of (certConstraints.rows || [])) {
      if (row.ref_table === 'channels') {
        // 删除错误的外键，添加正确的
        await db.execute(`ALTER TABLE channel_pro_certifications DROP CONSTRAINT IF EXISTS ${row.conname}`);
      }
    }
    
    // 检查是否有正确的外键约束
    const certFkCheck = await db.execute(`
      SELECT 1 FROM pg_constraint 
      WHERE contype = 'f' 
      AND conname = 'channel_pro_certifications_channel_id_fkey'
      AND conrelid = 'channel_pro_certifications'::regclass
    `);
    
    if (!certFkCheck.rows || certFkCheck.rows.length === 0) {
      await db.execute(`
        ALTER TABLE channel_pro_certifications 
        ADD CONSTRAINT channel_pro_certifications_channel_id_fkey 
        FOREIGN KEY (channel_id) REFERENCES channel_pro(id) ON DELETE CASCADE
      `);
    }

    // 修复 channel_pro_bans 表的外键和唯一约束
    const banConstraints = await db.execute(`
      SELECT conname, confrelid::regclass as ref_table
      FROM pg_constraint 
      WHERE contype = 'f' 
      AND conrelid = 'channel_pro_bans'::regclass
    `);
    
    for (const row of (banConstraints.rows || [])) {
      if (row.ref_table === 'channels') {
        await db.execute(`ALTER TABLE channel_pro_bans DROP CONSTRAINT IF EXISTS ${row.conname}`);
      }
    }
    
    // 检查唯一约束
    const banUniqueCheck = await db.execute(`
      SELECT 1 FROM pg_constraint 
      WHERE contype = 'u' 
      AND conname = 'channel_pro_bans_channel_id_key'
      AND conrelid = 'channel_pro_bans'::regclass
    `);
    
    if (!banUniqueCheck.rows || banUniqueCheck.rows.length === 0) {
      await db.execute(`ALTER TABLE channel_pro_bans ADD CONSTRAINT channel_pro_bans_channel_id_key UNIQUE (channel_id)`);
    }
    
    // 添加正确的外键约束
    const banFkCheck = await db.execute(`
      SELECT 1 FROM pg_constraint 
      WHERE contype = 'f' 
      AND conname = 'channel_pro_bans_channel_id_fkey'
      AND conrelid = 'channel_pro_bans'::regclass
    `);
    
    if (!banFkCheck.rows || banFkCheck.rows.length === 0) {
      await db.execute(`
        ALTER TABLE channel_pro_bans 
        ADD CONSTRAINT channel_pro_bans_channel_id_fkey 
        FOREIGN KEY (channel_id) REFERENCES channel_pro(id) ON DELETE CASCADE
      `);
    }
    
    console.log('[ChannelPro] 外键约束修复完成');
  } catch (e) {
    console.log('[ChannelPro] 外键约束修复跳过:', e);
  }

  // 修复关键表的序列
  try {
    console.log('[ChannelPro] 开始修复表序列...');
    
    const tablesToFix = [
      'channel_pro',
      'channel_pro_members',
      'channel_pro_admins',
      'channel_pro_boards',
      'channel_pro_chats',
      'channel_pro_messages',
      'channel_pro_shop_products',
      'channel_pro_member_tiers',
      'channel_pro_blacklist',
      'channel_pro_invite_codes',
      'channel_pro_certifications',
      'channel_pro_red_packets',
      'channel_pro_red_packet_claims'
    ];
    
    for (const tableName of tablesToFix) {
      try {
        await db.execute(`
          SELECT setval(
            pg_get_serial_sequence('${tableName}', 'id'),
            COALESCE((SELECT MAX(id) FROM ${tableName}), 0) + 1,
            false
          )
        `);
      } catch (e) {
        // 忽略单个表修复失败
      }
    }
    
    console.log('[ChannelPro] 表序列修复完成');
  } catch (e) {
    console.log('[ChannelPro] 表序列修复跳过:', e);
  }
}


// ==================== Drizzle ORM Schema ====================
import { pgTable, varchar, boolean, timestamp, serial, integer, text, jsonb, index } from "drizzle-orm/pg-core";

// 频道主表
export const channelProChannels = pgTable(
  "channel_pro",
  {
    id: serial("id").primaryKey(),
    ownerId: integer("owner_id").notNull(),
    name: varchar("name", { length: 50 }).notNull(),
    description: text("description"),
    logoUrl: varchar("logo_url", { length: 500 }),
    backgroundUrl: varchar("background_url", { length: 500 }),
    version: varchar("version", { length: 20 }).default('standard'),
    isActive: boolean("is_active").default(true),
    isPaused: boolean("is_paused").default(false),
    memberCount: integer("member_count").default(0),
    createdAt: timestamp("created_at", { mode: 'date' }).defaultNow(),
    updatedAt: timestamp("updated_at", { mode: 'date' }).defaultNow(),
    expiredAt: timestamp("expired_at", { mode: 'date' }),
    proMaxExpiredAt: timestamp("pro_max_expired_at", { mode: 'date' }),
    settings: jsonb("settings").$type<{
      entryMode?: string;
      entryPrice?: number;
      memberPrice?: number;
      memberCanVoice?: boolean;
      memberBadgeName?: string;
      memberBadgeColor?: string;
      readReceiptMode?: string;
      defaultChatInterval?: number;
      memberChatInterval?: number;
    }>(),
    certType: varchar("cert_type", { length: 50 }),
    certText: varchar("cert_text", { length: 50 }),
  },
  (table) => ({
    ownerIdx: index("idx_channel_pro_owner").on(table.ownerId),
  })
);

// 频道设置表
export const channelProSettings = pgTable(
  "channel_pro_settings",
  {
    id: serial("id").primaryKey(),
    channelId: integer("channel_id").notNull().unique(),
    entryMode: varchar("entry_mode", { length: 20 }).default('free'),
    entryPrice: integer("entry_price").default(0),
    memberPrice: integer("member_price").default(0),
    memberCanVoice: boolean("member_can_voice").default(true),
    memberBadgeName: varchar("member_badge_name", { length: 20 }).default('VIP'),
    memberBadgeColor: varchar("member_badge_color", { length: 20 }).default('#111111'),
    readReceiptMode: varchar("read_receipt_mode", { length: 20 }).default('off'),
    defaultChatInterval: integer("default_chat_interval").default(0),
    memberChatInterval: integer("member_chat_interval").default(0),
    createdAt: timestamp("created_at", { mode: 'date' }).defaultNow(),
    updatedAt: timestamp("updated_at", { mode: 'date' }).defaultNow(),
  }
);

// 全局设置表
export const channelProGlobalSettings = pgTable(
  "channel_pro_global_settings",
  {
    id: integer("id").primaryKey().default(1),
    createPrice: integer("create_price").default(55),
    defaultMonthlyPrice: integer("default_monthly_price").default(35),
    proMaxPrice: integer("pro_max_price").default(100),
    entryFeeRate: integer("entry_fee_rate").default(10),
    memberFeeRate: integer("member_fee_rate").default(10),
    shopFeeRate: integer("shop_fee_rate").default(15),
    maxMembersStandard: integer("max_members_standard").default(500),
    maxMembersProMax: integer("max_members_pro_max").default(0),
    maxAdminsStandard: integer("max_admins_standard").default(5),
    maxAdminsProMax: integer("max_admins_pro_max").default(0),
    maxBoardsStandard: integer("max_boards_standard").default(10),
    maxBoardsProMax: integer("max_boards_pro_max").default(0),
    maxChatsStandard: integer("max_chats_standard").default(5),
    maxChatsProMax: integer("max_chats_pro_max").default(0),
    maxProductsStandard: integer("max_products_standard").default(20),
    maxProductsProMax: integer("max_products_pro_max").default(0),
    maxBlacklistStandard: integer("max_blacklist_standard").default(500),
    maxBlacklistProMax: integer("max_blacklist_pro_max").default(0),
    maxInviteCodesStandard: integer("max_invite_codes_standard").default(50),
    maxInviteCodesProMax: integer("max_invite_codes_pro_max").default(0),
    createdAt: timestamp("created_at", { mode: 'date' }).defaultNow(),
    updatedAt: timestamp("updated_at", { mode: 'date' }).defaultNow(),
  }
);

// 频道管理员表
export const channelProAdmins = pgTable(
  "channel_pro_admins",
  {
    id: serial("id").primaryKey(),
    channelId: integer("channel_id").notNull(),
    userId: integer("user_id").notNull(),
    role: varchar("role", { length: 20 }).default('admin'),
    createdAt: timestamp("created_at", { mode: 'date' }).defaultNow(),
  },
  (table) => ({
    channelUserIdx: index("idx_channel_admins_channel_user").on(table.channelId, table.userId),
  })
);

// 频道成员表
export const channelProMembers = pgTable(
  "channel_pro_members",
  {
    id: serial("id").primaryKey(),
    channelId: integer("channel_id").notNull(),
    userId: integer("user_id").notNull(),
    nickname: varchar("nickname", { length: 50 }),
    role: varchar("role", { length: 20 }).default('member'),
    isMember: boolean("is_member").default(true),
    isPaidMember: boolean("is_member").default(false),
    memberTierId: integer("member_tier_id"),
    memberExpiredAt: timestamp("member_expired_at", { mode: 'date' }),
    joinedAt: timestamp("joined_at", { mode: 'date' }).defaultNow(),
    lastActiveAt: timestamp("last_active_at", { mode: 'date' }),
  },
  (table) => ({
    channelIdx: index("idx_channel_pro_members_channel").on(table.channelId),
    userIdx: index("idx_channel_pro_members_user").on(table.userId),
  })
);

// 会员等级配置表
export const channelProMemberTiers = pgTable(
  "channel_pro_member_tiers",
  {
    id: serial("id").primaryKey(),
    channelId: integer("channel_id").notNull(),
    name: varchar("name", { length: 20 }).notNull(),
    price: integer("price").default(0),
    canVoice: boolean("can_voice").default(true),
    badgeColor: varchar("badge_color", { length: 20 }).default('#111111'),
    badgeIcon: varchar("badge_icon", { length: 50 }),
    accessBoardIds: text("access_board_ids"),
    accessChatIds: text("access_chat_ids"),
    createdAt: timestamp("created_at", { mode: 'date' }).defaultNow(),
  }
);

// 黑名单表
export const channelProBlacklist = pgTable(
  "channel_pro_blacklist",
  {
    id: serial("id").primaryKey(),
    channelId: integer("channel_id").notNull(),
    userId: integer("user_id").notNull(),
    reason: text("reason"),
    bannedBy: integer("banned_by").notNull(),
    createdAt: timestamp("created_at", { mode: 'date' }).defaultNow(),
  }
);

// 邀请码表
export const channelProInviteCodes = pgTable(
  "channel_pro_invite_codes",
  {
    id: serial("id").primaryKey(),
    channelId: integer("channel_id").notNull(),
    code: varchar("code", { length: 20 }).notNull().unique(),
    maxUses: integer("max_uses").default(1),
    usedCount: integer("used_count").default(0),
    usedBy: integer("used_by"),
    usedAt: timestamp("used_at", { mode: 'date' }),
    expiredAt: timestamp("expired_at", { mode: 'date' }),
    createdBy: integer("created_by").notNull(),
    createdAt: timestamp("created_at", { mode: 'date' }).defaultNow(),
  }
);

// 板块表
export const channelProBoards = pgTable(
  "channel_pro_boards",
  {
    id: serial("id").primaryKey(),
    channelId: integer("channel_id").notNull(),
    parentId: integer("parent_id"),
    name: varchar("name", { length: 50 }).notNull(),
    description: text("description"),
    icon: varchar("icon", { length: 50 }),
    type: varchar("type", { length: 20 }).default('text'),
    isMemberOnly: boolean("is_member_only").default(false),
    chatInterval: integer("chat_interval").default(0),
    sortOrder: integer("order_index").default(0),
    isActive: boolean("is_active").default(true),
    createdAt: timestamp("created_at", { mode: 'date' }).defaultNow(),
  }
);

// 群聊表
export const channelProChats = pgTable(
  "channel_pro_chats",
  {
    id: serial("id").primaryKey(),
    channelId: integer("channel_id").notNull(),
    parentId: integer("parent_id"),
    name: varchar("name", { length: 50 }).notNull(),
    description: text("description"),
    icon: varchar("icon", { length: 50 }),
    isMemberOnly: boolean("is_member_only").default(false),
    chatInterval: integer("chat_interval").default(0),
    canVoice: boolean("can_voice").default(true),
    voicePermission: varchar("voice_permission", { length: 20 }).default('member'),
    readReceiptMode: varchar("read_receipt_mode", { length: 20 }).default('off'),
    sortOrder: integer("order_index").default(0),
    isActive: boolean("is_active").default(true),
    memberCount: integer("member_count").default(0),
    createdAt: timestamp("created_at", { mode: 'date' }).defaultNow(),
  }
);

// 群聊消息表
export const channelProMessages = pgTable(
  "channel_pro_messages",
  {
    id: serial("id").primaryKey(),
    chatId: integer("chat_id").notNull(),
    userId: integer("user_id").notNull(),
    content: text("content"),
    messageType: varchar("message_type", { length: 20 }).default('text'),
    mediaUrl: varchar("media_url", { length: 500 }),
    redPacketId: integer("red_packet_id"),
    replyTo: integer("reply_to"),
    isPinned: boolean("is_pinned").default(false),
    createdAt: timestamp("created_at", { mode: 'date' }).defaultNow(),
  },
  (table) => ({
    chatIdx: index("idx_channel_pro_messages_chat").on(table.chatId),
  })
);

// 消息已读记录表
export const channelProMessageReads = pgTable(
  "channel_pro_message_reads",
  {
    id: serial("id").primaryKey(),
    messageId: integer("message_id").notNull(),
    userId: integer("user_id").notNull(),
    readAt: timestamp("read_at", { mode: 'date' }).defaultNow(),
  }
);

// 商品表
export const channelProShopProducts = pgTable(
  "channel_pro_shop_products",
  {
    id: serial("id").primaryKey(),
    channelId: integer("channel_id").notNull(),
    name: varchar("name", { length: 100 }).notNull(),
    description: text("description"),
    type: varchar("type", { length: 20 }).notNull(),
    price: integer("price").notNull(),
    stock: integer("stock").default(0),
    soldCount: integer("sold_count").default(0),
    coverImage: varchar("cover_image", { length: 500 }),
    isActive: boolean("is_active").default(true),
    createdAt: timestamp("created_at", { mode: 'date' }).defaultNow(),
    updatedAt: timestamp("updated_at", { mode: 'date' }).defaultNow(),
  },
  (table) => ({
    channelIdx: index("idx_channel_pro_products_channel").on(table.channelId),
  })
);

// 商品卡密库存表
export const channelProProductKeys = pgTable(
  "channel_pro_product_keys",
  {
    id: serial("id").primaryKey(),
    productId: integer("product_id").notNull(),
    cardKey: text("card_key").notNull(),
    isSold: boolean("is_sold").default(false),
    soldTo: integer("sold_to"),
    soldAt: timestamp("sold_at", { mode: 'date' }),
    createdAt: timestamp("created_at", { mode: 'date' }).defaultNow(),
  }
);

// 商品图片库存表
export const channelProProductImages = pgTable(
  "channel_pro_product_images",
  {
    id: serial("id").primaryKey(),
    productId: integer("product_id").notNull(),
    imageUrl: varchar("image_url", { length: 500 }).notNull(),
    isSold: boolean("is_sold").default(false),
    soldTo: integer("sold_to"),
    soldAt: timestamp("sold_at", { mode: 'date' }),
    createdAt: timestamp("created_at", { mode: 'date' }).defaultNow(),
  }
);

// 商品链接库存表
export const channelProProductLinks = pgTable(
  "channel_pro_product_links",
  {
    id: serial("id").primaryKey(),
    productId: integer("product_id").notNull(),
    linkUrl: text("link_url").notNull(),
    isSold: boolean("is_sold").default(false),
    soldTo: integer("sold_to"),
    soldAt: timestamp("sold_at", { mode: 'date' }),
    createdAt: timestamp("created_at", { mode: 'date' }).defaultNow(),
  }
);

// 订单表
export const channelProShopOrders = pgTable(
  "channel_pro_shop_orders",
  {
    id: serial("id").primaryKey(),
    channelId: integer("channel_id").notNull(),
    productId: integer("product_id").notNull(),
    buyerId: integer("buyer_id").notNull(),
    price: integer("price").notNull(),
    feeRate: integer("fee_rate").default(15),
    feeAmount: integer("fee_amount"),
    sellerAmount: integer("seller_amount"),
    status: varchar("status", { length: 20 }).default('pending'),
    deliveredContent: text("delivered_content"),
    createdAt: timestamp("created_at", { mode: 'date' }).defaultNow(),
    completedAt: timestamp("completed_at", { mode: 'date' }),
  }
);

// 收益记录表
export const channelProEarnings = pgTable(
  "channel_pro_earnings",
  {
    id: serial("id").primaryKey(),
    channelId: integer("channel_id").notNull(),
    type: varchar("type", { length: 20 }).notNull(),
    amount: integer("amount").notNull(),
    feeAmount: integer("fee_amount"),
    fromUserId: integer("from_user_id"),
    orderId: integer("order_id"),
    description: text("description"),
    createdAt: timestamp("created_at", { mode: 'date' }).defaultNow(),
  }
);

// 频道认证表
export const channelProCertifications = pgTable(
  "channel_pro_certifications",
  {
    id: serial("id").primaryKey(),
    channelId: integer("channel_id").notNull().unique(),
    certType: varchar("cert_type", { length: 50 }).notNull(),
    certIcon: varchar("cert_icon", { length: 100 }),
    certText: varchar("cert_text", { length: 50 }),
    certifiedBy: integer("certified_by").notNull(),
    createdAt: timestamp("created_at", { mode: 'date' }).defaultNow(),
  }
);

// 红包表
export const channelProRedPackets = pgTable(
  "channel_pro_red_packets",
  {
    id: serial("id").primaryKey(),
    chatId: integer("chat_id").notNull(),
    senderId: integer("sender_id").notNull(),
    totalAmount: integer("total_amount").notNull(),
    count: integer("count").notNull(),
    remainCount: integer("remain_count"),
    remainAmount: integer("remain_amount"),
    message: text("message"),
    expiredAt: timestamp("expired_at", { mode: 'date' }),
    createdAt: timestamp("created_at", { mode: 'date' }).defaultNow(),
  }
);

// 红包领取记录表
export const channelProRedPacketClaims = pgTable(
  "channel_pro_red_packet_claims",
  {
    id: serial("id").primaryKey(),
    redPacketId: integer("red_packet_id").notNull(),
    userId: integer("user_id").notNull(),
    amount: integer("amount").notNull(),
    claimedAt: timestamp("claimed_at", { mode: 'date' }).defaultNow(),
  }
);
