import { getDb } from 'coze-coding-dev-sdk';

/**
 * 确保所有必要的表存在
 */
export async function ensureAllTables() {
  await ensureUsersTable();
  await ensureLoginKeysTable();
  await ensureVerificationCodesTable();
  await ensureProductsTable();
  await ensureOrdersTable();
  await ensureNewsTable();
  await ensureCommentsTable();
  await ensureCommentViolationsTable();
  await ensurePointHistoriesTable();
  await ensureRewardsTable();
  await ensureRewardHistoriesTable();
  await ensureTasksTable();
  await ensureTaskSubmissionsTable();
  await ensureUserTaskFailuresTable();
  await ensureSubmittedImageHashesTable();
  await ensureCommentPenaltiesTable();
  await ensureAdminNotificationSettingsTable();
  await ensureSystemConfigTable();
  await ensureCaptchaLogsTable();
  await ensureInvitationCodesTable();
  await ensureInvitationBindRecordsTable();
  await ensureInvitationMilestonesTable();
  await ensureUserLotteryInfoTable();
  await ensureLotteryRecordsTable();
  await ensurePopupsTable();
  await ensurePopupViewsTable();
  await ensureNotificationsTable();
  await ensurePostsTable();
  await ensurePostImagesTable();
  await ensurePostTipsTable();
  await ensureModeratorsTable();
  await ensureThemeOwnershipTable();
  await ensurePaymentOrdersTable();
  await ensureThemeEquipmentsTable();
  await ensureThemesTable();
  await ensureUserSignInsTable();
  await ensureChannelsTable();
  await ensureChannelAdminsTable();
  await ensureUserFollowsTable();
  await ensureOnlineUsersTable();
  await ensurePostViewsTable();
  await ensureChatMessagesTable();
  await ensureChatReadsTable();
  // 新增：视频、@用户、位置、话题、投票相关表
  await ensurePostVideosTable();
  await ensurePostMentionsTable();
  await ensureTopicsTable();
  await ensurePostTopicsTable();
  await ensurePollsTable();
  await ensurePollOptionsTable();
  await ensurePollVotesTable();
  // AEGIS智能安全系统相关表
  await ensureUserFeatureRestrictionsTable();
  await ensureAegisLearningDataTable();
  await ensureAegisBehaviorPatternsTable();
  await ensureAegisUserProfilesTable();
  await ensureAegisModelHistoryTable();
  // 插件系统相关表
  await ensurePluginsTable();
  await ensurePluginVersionsTable();
  await ensurePluginPurchasesTable();
  await ensurePluginReviewsTable();
  await ensurePluginApisTable();
  await ensurePluginHooksTable();
  await ensurePluginPermissionsTable();
  await ensurePluginLogsTable();
  await ensureUserInstalledPluginsTable();
  // 公告系统相关表
  await ensureSiteNoticesTable();
  await ensureAnnouncementReadsTable();
  // Minecraft 联动系统相关表
  await ensureMcBindingsTable();
  await ensureMcTasksTable();
  await ensureMcPlayerProgressTable();
  // 短视频平台账号绑定表
  await ensureVideoAccountsTable();
  // 赛事系统相关表
  await ensureTournamentTables();
  // 分享口令系统相关表
  await ensureShareCodesTable();
  // 邮件系统相关表
  await ensureMailSystemTables();
  // 引导页系统相关表
  await ensureGuidePagesTable();
  // 收录资源系统相关表
  await ensureResourceTables();
  // 游戏平台相关表（games / game_reviews）
  await ensureGamesTables();
  // 私信/群聊系统相关表
  // 聊天已精简为公共聊天室（chat_messages），v2 私信/群聊相关表已弃用
  await dropLegacyChatTables();
  // search_records 表在 /api/search/record 和 /api/search/hot-keywords 中按需创建
  // AEGIS v2 反作弊系统（表库重建 + 功能注册表种子，带迁移标记幂等跳过）
  const { ensureAegisTablesV2 } = await import('@/lib/aegis/tables');
  await ensureAegisTablesV2();
}

/**
 * 确保 channels 表存在（频道表）
 */
export async function ensureChannelsTable() {
  const db = await getDb();

  try {
    const checkTable = await db.execute(`
      SELECT table_name FROM information_schema.tables WHERE table_name = 'channels'
    `);

    if (checkTable.rows.length === 0) {
      console.log('channels 表不存在，正在创建...');
      await db.execute(`
        CREATE TABLE channels (
          id SERIAL PRIMARY KEY,
          name VARCHAR(100) NOT NULL UNIQUE,
          description TEXT,
          icon_key VARCHAR(255),
          icon_url TEXT,
          creator_id INTEGER NOT NULL,
          is_official BOOLEAN DEFAULT FALSE,
          ban_status VARCHAR(20) DEFAULT 'active',
          ban_reason TEXT,
          post_count INTEGER DEFAULT 0,
          today_post_count INTEGER DEFAULT 0,
          last_post_date DATE,
          created_at TIMESTAMP DEFAULT NOW(),
          updated_at TIMESTAMP DEFAULT NOW()
        )
      `);
      await db.execute(`CREATE INDEX idx_channels_creator ON channels(creator_id)`);
      await db.execute(`CREATE INDEX idx_channels_official ON channels(is_official)`);
      await db.execute(`CREATE INDEX idx_channels_today_count ON channels(today_post_count DESC)`);
      await db.execute(`CREATE INDEX idx_channels_ban_status ON channels(ban_status)`);
      console.log('channels 表创建成功');
    }

    // 检查 ban_status 列是否存在（无论表是新创建还是已存在）
    const checkBanStatus = await db.execute(`
      SELECT column_name FROM information_schema.columns
      WHERE table_name = 'channels' AND column_name = 'ban_status'
    `);

    if (checkBanStatus.rows.length === 0) {
      console.log('channels 表缺少 ban_status 列，正在添加...');
      await db.execute(`ALTER TABLE channels ADD COLUMN ban_status VARCHAR(20) DEFAULT 'active'`);
      await db.execute(`CREATE INDEX idx_channels_ban_status ON channels(ban_status)`);
      console.log('ban_status 列添加成功');
    }

    // 检查 ban_reason 列是否存在
    const checkBanReason = await db.execute(`
      SELECT column_name FROM information_schema.columns
      WHERE table_name = 'channels' AND column_name = 'ban_reason'
    `);

    if (checkBanReason.rows.length === 0) {
      console.log('channels 表缺少 ban_reason 列，正在添加...');
      await db.execute(`ALTER TABLE channels ADD COLUMN ban_reason TEXT`);
      console.log('ban_reason 列添加成功');
    }

    // 检查 last_post_date 列是否存在（用于重置每日发帖计数）
    const checkLastPostDate = await db.execute(`
      SELECT column_name FROM information_schema.columns
      WHERE table_name = 'channels' AND column_name = 'last_post_date'
    `);

    if (checkLastPostDate.rows.length === 0) {
      console.log('channels 表缺少 last_post_date 列，正在添加...');
      await db.execute(`ALTER TABLE channels ADD COLUMN last_post_date DATE`);
      console.log('last_post_date 列添加成功');
    }

    // 检查 today_post_count 列是否存在
    const checkTodayPostCount = await db.execute(`
      SELECT column_name FROM information_schema.columns
      WHERE table_name = 'channels' AND column_name = 'today_post_count'
    `);

    if (checkTodayPostCount.rows.length === 0) {
      console.log('channels 表缺少 today_post_count 列，正在添加...');
      await db.execute(`ALTER TABLE channels ADD COLUMN today_post_count INTEGER DEFAULT 0`);
      console.log('today_post_count 列添加成功');
    }

    // 检查 post_count 列是否存在
    const checkPostCount = await db.execute(`
      SELECT column_name FROM information_schema.columns
      WHERE table_name = 'channels' AND column_name = 'post_count'
    `);

    if (checkPostCount.rows.length === 0) {
      console.log('channels 表缺少 post_count 列，正在添加...');
      await db.execute(`ALTER TABLE channels ADD COLUMN post_count INTEGER DEFAULT 0`);
      console.log('post_count 列添加成功');
    }

    // 确保默认官方频道存在（移到表检查之外，确保总是执行）
    const checkOfficial = await db.execute(`
      SELECT id FROM channels WHERE is_official = true LIMIT 1
    `);
    
    if (checkOfficial.rows.length === 0) {
      console.log('没有官方频道，正在创建默认官方频道...');
      // 获取第一个用户作为创建者，如果没有用户则使用 ID=1
      const firstUser = await db.execute(`SELECT id FROM users ORDER BY id LIMIT 1`);
      const creatorId = firstUser.rows.length > 0 ? firstUser.rows[0].id : 1;
      
      await db.execute(`
        INSERT INTO channels (name, description, creator_id, is_official, post_count)
        VALUES ('全部频道', '官方频道，展示所有帖子', ${creatorId}, true, 0)
        ON CONFLICT (name) DO NOTHING
      `);
      console.log('默认官方频道创建成功');
    }
  } catch (error) {
    console.error('确保 channels 表存在时出错:', error);
    throw error;
  }
}

/**
 * 确保 channel_admins 表存在（频道管理员表）
 */
export async function ensureChannelAdminsTable() {
  const db = await getDb();

  try {
    const checkTable = await db.execute(`
      SELECT table_name FROM information_schema.tables WHERE table_name = 'channel_admins'
    `);

    if (checkTable.rows.length === 0) {
      console.log('channel_admins 表不存在，正在创建...');
      await db.execute(`
        CREATE TABLE channel_admins (
          id SERIAL PRIMARY KEY,
          channel_id INTEGER NOT NULL,
          user_id INTEGER NOT NULL,
          role VARCHAR(20) DEFAULT 'admin',
          created_at TIMESTAMP DEFAULT NOW(),
          FOREIGN KEY (channel_id) REFERENCES channels(id) ON DELETE CASCADE,
          UNIQUE(channel_id, user_id)
        )
      `);
      await db.execute(`CREATE INDEX idx_channel_admins_channel ON channel_admins(channel_id)`);
      await db.execute(`CREATE INDEX idx_channel_admins_user ON channel_admins(user_id)`);
      console.log('channel_admins 表创建成功');
    }
  } catch (error) {
    console.error('确保 channel_admins 表存在时出错:', error);
    throw error;
  }
}

/**
 * 确保 user_follows 表存在（用户关注表）
 */
export async function ensureUserFollowsTable() {
  const db = await getDb();

  try {
    const checkTable = await db.execute(`
      SELECT table_name FROM information_schema.tables WHERE table_name = 'user_follows'
    `);

    if (checkTable.rows.length === 0) {
      console.log('user_follows 表不存在，正在创建...');
      await db.execute(`
        CREATE TABLE user_follows (
          id SERIAL PRIMARY KEY,
          follower_id INTEGER NOT NULL,
          following_id INTEGER NOT NULL,
          created_at TIMESTAMP DEFAULT NOW(),
          FOREIGN KEY (follower_id) REFERENCES users(id) ON DELETE CASCADE,
          FOREIGN KEY (following_id) REFERENCES users(id) ON DELETE CASCADE,
          UNIQUE(follower_id, following_id)
        )
      `);
      console.log('user_follows 表创建成功');
    }

    // 确保索引存在（无论表是新创建还是已存在）
    const checkFollowerIdx = await db.execute(`
      SELECT indexname FROM pg_indexes 
      WHERE tablename = 'user_follows' AND indexname = 'idx_user_follows_follower'
    `);
    if (checkFollowerIdx.rows.length === 0) {
      console.log('创建 idx_user_follows_follower 索引...');
      await db.execute(`CREATE INDEX idx_user_follows_follower ON user_follows(follower_id)`);
    }

    const checkFollowingIdx = await db.execute(`
      SELECT indexname FROM pg_indexes 
      WHERE tablename = 'user_follows' AND indexname = 'idx_user_follows_following'
    `);
    if (checkFollowingIdx.rows.length === 0) {
      console.log('创建 idx_user_follows_following 索引...');
      await db.execute(`CREATE INDEX idx_user_follows_following ON user_follows(following_id)`);
    }

    // 检查 created_at 列是否存在
    const checkCreatedAt = await db.execute(`
      SELECT column_name FROM information_schema.columns
      WHERE table_name = 'user_follows' AND column_name = 'created_at'
    `);
    if (checkCreatedAt.rows.length === 0) {
      console.log('user_follows 表缺少 created_at 列，正在添加...');
      await db.execute(`ALTER TABLE user_follows ADD COLUMN created_at TIMESTAMP DEFAULT NOW()`);
    }
  } catch (error) {
    console.error('确保 user_follows 表存在时出错:', error);
    throw error;
  }
}

/**
 * 确保 users 表存在
 */
export async function ensureUsersTable() {
  const db = await getDb();

  try {
    const checkTable = await db.execute(`
      SELECT table_name FROM information_schema.tables WHERE table_name = 'users'
    `);

    if (checkTable.rows.length === 0) {
      console.log('users 表不存在，正在创建...');
      await db.execute(`
        CREATE TABLE users (
          id SERIAL PRIMARY KEY,
          email VARCHAR(255) NOT NULL UNIQUE,
          password_hash VARCHAR(255),
          contribution_points INTEGER DEFAULT 0,
          ban_status VARCHAR(20) DEFAULT 'active',
          ban_reason TEXT,
          created_at TIMESTAMP DEFAULT NOW(),
          updated_at TIMESTAMP DEFAULT NOW()
        )
      `);
      await db.execute(`CREATE INDEX idx_users_email ON users(email)`);
      console.log('users 表创建成功');
    } else {
      // 检查 ban_status 列是否存在
      const checkBanStatus = await db.execute(`
        SELECT column_name FROM information_schema.columns
        WHERE table_name = 'users' AND column_name = 'ban_status'
      `);

      if (checkBanStatus.rows.length === 0) {
        console.log('users 表缺少 ban_status 列，正在添加...');
        await db.execute(`ALTER TABLE users ADD COLUMN ban_status VARCHAR(20) DEFAULT 'active'`);
        console.log('ban_status 列添加成功');
      }

      // 检查 ban_reason 列是否存在
      const checkBanReason = await db.execute(`
        SELECT column_name FROM information_schema.columns
        WHERE table_name = 'users' AND column_name = 'ban_reason'
      `);

      if (checkBanReason.rows.length === 0) {
        console.log('users 表缺少 ban_reason 列，正在添加...');
        await db.execute(`ALTER TABLE users ADD COLUMN ban_reason TEXT`);
        console.log('ban_reason 列添加成功');
      }

      // 检查 comment_banned_until 列是否存在
      const checkCommentBan = await db.execute(`
        SELECT column_name FROM information_schema.columns
        WHERE table_name = 'users' AND column_name = 'comment_banned_until'
      `);

      if (checkCommentBan.rows.length === 0) {
        console.log('users 表缺少 comment_banned_until 列，正在添加...');
        await db.execute(`ALTER TABLE users ADD COLUMN comment_banned_until TIMESTAMP`);
        console.log('comment_banned_until 列添加成功');
      }

      // 检查 qq_openid 列是否存在
      const checkQQOpenId = await db.execute(`
        SELECT column_name FROM information_schema.columns
        WHERE table_name = 'users' AND column_name = 'qq_openid'
      `);

      if (checkQQOpenId.rows.length === 0) {
        console.log('users 表缺少 qq_openid 列，正在添加...');
        await db.execute(`ALTER TABLE users ADD COLUMN qq_openid VARCHAR(255) UNIQUE`);
        console.log('qq_openid 列添加成功');
      }

      // 检查 wechat_openid 列是否存在
      const checkWechatOpenId = await db.execute(`
        SELECT column_name FROM information_schema.columns
        WHERE table_name = 'users' AND column_name = 'wechat_openid'
      `);

      if (checkWechatOpenId.rows.length === 0) {
        console.log('users 表缺少 wechat_openid 列，正在添加...');
        await db.execute(`ALTER TABLE users ADD COLUMN wechat_openid VARCHAR(255) UNIQUE`);
        console.log('wechat_openid 列添加成功');
      }

      // 检查 username 列是否存在
      const checkUsername = await db.execute(`
        SELECT column_name FROM information_schema.columns
        WHERE table_name = 'users' AND column_name = 'username'
      `);

      if (checkUsername.rows.length === 0) {
        console.log('users 表缺少 username 列，正在添加...');
        await db.execute(`ALTER TABLE users ADD COLUMN username VARCHAR(255)`);
        console.log('username 列添加成功');
      }

      // 检查 experience 列是否存在
      const checkExperience = await db.execute(`
        SELECT column_name FROM information_schema.columns
        WHERE table_name = 'users' AND column_name = 'experience'
      `);

      if (checkExperience.rows.length === 0) {
        console.log('users 表缺少 experience 列，正在添加...');
        await db.execute(`ALTER TABLE users ADD COLUMN experience INTEGER DEFAULT 0`);
        console.log('experience 列添加成功');
      }

      // 检查 last_experience_date 列是否存在
      const checkLastExperienceDate = await db.execute(`
        SELECT column_name FROM information_schema.columns
        WHERE table_name = 'users' AND column_name = 'last_experience_date'
      `);

      if (checkLastExperienceDate.rows.length === 0) {
        console.log('users 表缺少 last_experience_date 列，正在添加...');
        await db.execute(`ALTER TABLE users ADD COLUMN last_experience_date DATE`);
        console.log('last_experience_date 列添加成功');
      }

      // 检查 bio 列是否存在
      const checkBio = await db.execute(`
        SELECT column_name FROM information_schema.columns
        WHERE table_name = 'users' AND column_name = 'bio'
      `);

      if (checkBio.rows.length === 0) {
        console.log('users 表缺少 bio 列，正在添加...');
        await db.execute(`ALTER TABLE users ADD COLUMN bio TEXT`);
        console.log('bio 列添加成功');
      }

      // 检查 avatar 列是否存在
      const checkAvatar = await db.execute(`
        SELECT column_name FROM information_schema.columns
        WHERE table_name = 'users' AND column_name = 'avatar'
      `);

      if (checkAvatar.rows.length === 0) {
        console.log('users 表缺少 avatar 列，正在添加...');
        await db.execute(`ALTER TABLE users ADD COLUMN avatar TEXT`);
        console.log('avatar 列添加成功');
      }

      // 检查 fire_coins 列是否存在
      const checkFireCoins = await db.execute(`
        SELECT column_name FROM information_schema.columns
        WHERE table_name = 'users' AND column_name = 'fire_coins'
      `);

      if (checkFireCoins.rows.length === 0) {
        console.log('users 表缺少 fire_coins 列，正在添加...');
        await db.execute(`ALTER TABLE users ADD COLUMN fire_coins INTEGER DEFAULT 0`);
        console.log('fire_coins 列添加成功');
      }

      // 检查 banned_at 列是否存在
      const checkBannedAt = await db.execute(`
        SELECT column_name FROM information_schema.columns
        WHERE table_name = 'users' AND column_name = 'banned_at'
      `);

      if (checkBannedAt.rows.length === 0) {
        console.log('users 表缺少 banned_at 列，正在添加...');
        await db.execute(`ALTER TABLE users ADD COLUMN banned_at TIMESTAMP`);
        console.log('banned_at 列添加成功');
      }

      // 检查 banned_until 列是否存在
      const checkBannedUntil = await db.execute(`
        SELECT column_name FROM information_schema.columns
        WHERE table_name = 'users' AND column_name = 'banned_until'
      `);

      if (checkBannedUntil.rows.length === 0) {
        console.log('users 表缺少 banned_until 列，正在添加...');
        await db.execute(`ALTER TABLE users ADD COLUMN banned_until TIMESTAMP`);
        console.log('banned_until 列添加成功');
      }

      // 检查 privacy_mode 列是否存在（防打扰模式，默认开启）
      const checkPrivacyMode = await db.execute(`
        SELECT column_name FROM information_schema.columns
        WHERE table_name = 'users' AND column_name = 'privacy_mode'
      `);

      if (checkPrivacyMode.rows.length === 0) {
        console.log('users 表缺少 privacy_mode 列，正在添加...');
        await db.execute(`ALTER TABLE users ADD COLUMN privacy_mode BOOLEAN DEFAULT TRUE`);
        console.log('privacy_mode 列添加成功');
      }

      // 检查 nickname 列是否存在（聊天/赛事等模块引用）
      const checkNickname = await db.execute(`
        SELECT column_name FROM information_schema.columns
        WHERE table_name = 'users' AND column_name = 'nickname'
      `);
      if (checkNickname.rows.length === 0) {
        console.log('users 表缺少 nickname 列，正在添加...');
        await db.execute(`ALTER TABLE users ADD COLUMN nickname VARCHAR(255)`);
        await db.execute(`UPDATE users SET nickname = username WHERE nickname IS NULL OR nickname = ''`);
        console.log('nickname 列添加成功');
      }

      // 检查 avatar_url 列是否存在（聊天/赛事等模块引用）
      const checkAvatarUrl = await db.execute(`
        SELECT column_name FROM information_schema.columns
        WHERE table_name = 'users' AND column_name = 'avatar_url'
      `);
      if (checkAvatarUrl.rows.length === 0) {
        console.log('users 表缺少 avatar_url 列，正在添加...');
        await db.execute(`ALTER TABLE users ADD COLUMN avatar_url TEXT`);
        await db.execute(`UPDATE users SET avatar_url = avatar WHERE avatar_url IS NULL AND avatar IS NOT NULL`);
        console.log('avatar_url 列添加成功');
      }

      // 修复序列：确保自增序列与实际最大ID同步
      try {
        console.log('正在修复 users 表的序列...');
        await db.execute(`
          SELECT setval(
            pg_get_serial_sequence('users', 'id'),
            COALESCE((SELECT MAX(id) FROM users), 0) + 1,
            false
          )
        `);
        console.log('users 表序列修复成功');
      } catch (seqError) {
        console.log('users 表序列修复跳过（可能序列已正常）');
      }
    }
  } catch (error) {
    console.error('确保 users 表存在时出错:', error);
    throw error;
  }
}

/**
 * 确保 captcha_logs 表存在
 */

/**
 * 确保 verification_codes 表存在
 */
export async function ensureVerificationCodesTable() {
  const db = await getDb();

  try {
    const checkTable = await db.execute(`
      SELECT table_name FROM information_schema.tables WHERE table_name = 'verification_codes'
    `);

    if (checkTable.rows.length === 0) {
      console.log('verification_codes 表不存在，正在创建...');
      await db.execute(`
        CREATE TABLE verification_codes (
          id SERIAL PRIMARY KEY,
          email VARCHAR(255) NOT NULL,
          code VARCHAR(6) NOT NULL,
          expires_at TIMESTAMP NOT NULL,
          used BOOLEAN DEFAULT FALSE,
          created_at TIMESTAMP DEFAULT NOW()
        )
      `);
      await db.execute(`CREATE INDEX idx_verification_codes_email_code ON verification_codes(email, code)`);
      console.log('verification_codes 表创建成功');
    }
  } catch (error) {
    console.error('确保 verification_codes 表存在时出错:', error);
    throw error;
  }
}

/**
 * 确保 captcha_logs 表存在
 */

/**
 * 确保 products 表存在
 */
export async function ensureProductsTable() {
  const db = await getDb();

  try {
    const checkTable = await db.execute(`
      SELECT table_name FROM information_schema.tables WHERE table_name = 'products'
    `);

    if (checkTable.rows.length === 0) {
      console.log('products 表不存在，正在创建...');
      await db.execute(`
        CREATE TABLE products (
          id SERIAL PRIMARY KEY,
          name VARCHAR(255) NOT NULL,
          description TEXT,
          points INTEGER NOT NULL DEFAULT 0,
          image_url VARCHAR(500),
          stock INTEGER DEFAULT 0,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          image_key VARCHAR(500)
        )
      `);
      console.log('products 表创建成功');
    } else {
      // 检查 image_key 列是否存在
      const checkImageKey = await db.execute(`
        SELECT column_name FROM information_schema.columns
        WHERE table_name = 'products' AND column_name = 'image_key'
      `);

      if (checkImageKey.rows.length === 0) {
        console.log('products 表缺少 image_key 列，正在添加...');
        await db.execute(`ALTER TABLE products ADD COLUMN image_key VARCHAR(500)`);
        console.log('image_key 列添加成功');
      }

      // 检查 points 列是否存在（用于从 price 迁移）
      const checkPoints = await db.execute(`
        SELECT column_name FROM information_schema.columns
        WHERE table_name = 'products' AND column_name = 'points'
      `);

      if (checkPoints.rows.length === 0) {
        console.log('products 表缺少 points 列，正在添加...');
        // 检查是否有 price 列
        const checkPrice = await db.execute(`
          SELECT column_name FROM information_schema.columns
          WHERE table_name = 'products' AND column_name = 'price'
        `);

        if (checkPrice.rows.length > 0) {
          // 从 price 列迁移数据到 points 列
          await db.execute(`ALTER TABLE products ADD COLUMN points INTEGER NOT NULL DEFAULT 0`);
          await db.execute(`UPDATE products SET points = CAST(price AS INTEGER)`);
          console.log('points 列添加成功，已从 price 列迁移数据');

          // 删除旧的 price 列
          console.log('正在删除旧的 price 列...');
          await db.execute(`ALTER TABLE products DROP COLUMN price`);
          console.log('price 列删除成功');
        } else {
          await db.execute(`ALTER TABLE products ADD COLUMN points INTEGER NOT NULL DEFAULT 0`);
          console.log('points 列添加成功');
        }
      } else {
        // 检查是否还有旧的 price 列，如果有则删除
        const checkPrice = await db.execute(`
          SELECT column_name FROM information_schema.columns
          WHERE table_name = 'products' AND column_name = 'price'
        `);

        if (checkPrice.rows.length > 0) {
          console.log('发现旧的 price 列，正在删除...');
          await db.execute(`ALTER TABLE products DROP COLUMN price`);
          console.log('price 列删除成功');
        }
      }
    }
  } catch (error) {
    console.error('确保 products 表存在时出错:', error);
    throw error;
  }
}

/**
 * 确保 captcha_logs 表存在
 */

/**
 * 确保 orders 表存在
 */
export async function ensureOrdersTable() {
  const db = await getDb();

  try {
    const checkTable = await db.execute(`
      SELECT table_name FROM information_schema.tables WHERE table_name = 'orders'
    `);

    if (checkTable.rows.length === 0) {
      console.log('orders 表不存在，正在创建...');
      await db.execute(`
        CREATE TABLE orders (
          id SERIAL PRIMARY KEY,
          user_id INTEGER NOT NULL,
          product_id INTEGER NOT NULL,
          product_name VARCHAR(255) NOT NULL,
          product_price DECIMAL(10,2) NOT NULL,
          points_used INTEGER NOT NULL,
          status VARCHAR(20) NOT NULL DEFAULT 'pending',
          remark TEXT,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          processed_at TIMESTAMP
        )
      `);
      await db.execute(`CREATE INDEX idx_orders_user_id ON orders(user_id)`);
      console.log('orders 表创建成功');
    }
  } catch (error) {
    console.error('确保 orders 表存在时出错:', error);
    throw error;
  }
}

/**
 * 确保 captcha_logs 表存在
 */

/**
 * 确保 news 表存在
 */
export async function ensureNewsTable() {
  const db = await getDb();

  try {
    // 检查表是否存在
    const checkTable = await db.execute(`
      SELECT table_name FROM information_schema.tables WHERE table_name = 'news'
    `);

    if (checkTable.rows.length === 0) {
      console.log('news 表不存在，正在创建...');
      await db.execute(`
        CREATE TABLE news (
          id SERIAL PRIMARY KEY,
          title VARCHAR(255) NOT NULL,
          content TEXT NOT NULL,
          content_type VARCHAR(20) DEFAULT 'markdown',
          image_keys TEXT[],
          is_active BOOLEAN DEFAULT TRUE,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
      `);
      await db.execute(`CREATE INDEX idx_news_created_at ON news(created_at)`);
      console.log('news 表创建成功');
    } else {
      // 检查并添加新列
      const existingColumns = await db.execute(`
        SELECT column_name FROM information_schema.columns
        WHERE table_name = 'news'
      `);
      const columnNames = existingColumns.rows.map(row => row.column_name);

      if (!columnNames.includes('content_type')) {
        await db.execute(`ALTER TABLE news ADD COLUMN content_type VARCHAR(20) DEFAULT 'markdown'`);
        console.log('news 表添加 content_type 列成功');
      }
      if (!columnNames.includes('image_keys')) {
        await db.execute(`ALTER TABLE news ADD COLUMN image_keys TEXT[]`);
        console.log('news 表添加 image_keys 列成功');
      }
    }
  } catch (error) {
    console.error('确保 news 表存在时出错:', error);
    throw error;
  }
}

/**
 * 确保 captcha_logs 表存在
 */

/**
 * 确保 comments 表存在
 */
export async function ensureCommentsTable() {
  const db = await getDb();

  try {
    const checkTable = await db.execute(`
      SELECT table_name FROM information_schema.tables WHERE table_name = 'comments'
    `);

    if (checkTable.rows.length === 0) {
      console.log('comments 表不存在，正在创建...');
      await db.execute(`
        CREATE TABLE comments (
          id SERIAL PRIMARY KEY,
          news_id INTEGER NOT NULL,
          user_id INTEGER NOT NULL,
          content TEXT NOT NULL,
          status VARCHAR(20) DEFAULT 'approved',
          ai_review_result TEXT,
          ai_review_reason TEXT,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
      `);
      await db.execute(`CREATE INDEX idx_comments_news_id ON comments(news_id)`);
      await db.execute(`CREATE INDEX idx_comments_user_id ON comments(user_id)`);
      await db.execute(`CREATE INDEX idx_comments_status ON comments(status)`);
      console.log('comments 表创建成功');
    } else {
      // 修复序列：确保自增序列与实际最大ID同步
      try {
        console.log('正在修复 comments 表的序列...');
        await db.execute(`
          SELECT setval(
            pg_get_serial_sequence('comments', 'id'),
            COALESCE((SELECT MAX(id) FROM comments), 0) + 1,
            false
          )
        `);
        console.log('comments 表序列修复成功');
      } catch (seqError) {
        console.log('comments 表序列修复跳过（可能序列已正常）');
      }
    }
  } catch (error) {
    console.error('确保 comments 表存在时出错:', error);
    throw error;
  }
}

/**
 * 确保 captcha_logs 表存在
 */

/**
 * 确保 comment_violations 表存在
 */
export async function ensureCommentViolationsTable() {
  const db = await getDb();

  try {
    const checkTable = await db.execute(`
      SELECT table_name FROM information_schema.tables WHERE table_name = 'comment_violations'
    `);

    if (checkTable.rows.length === 0) {
      console.log('comment_violations 表不存在，正在创建...');
      await db.execute(`
        CREATE TABLE comment_violations (
          id SERIAL PRIMARY KEY,
          news_id INTEGER NOT NULL,
          user_id INTEGER NOT NULL,
          comment_content TEXT NOT NULL,
          violation_reason TEXT NOT NULL,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
      `);
      await db.execute(`CREATE INDEX idx_comment_violations_news_id ON comment_violations(news_id)`);
      await db.execute(`CREATE INDEX idx_comment_violations_user_id ON comment_violations(user_id)`);
      console.log('comment_violations 表创建成功');
    }
  } catch (error) {
    console.error('确保 comment_violations 表存在时出错:', error);
    throw error;
  }
}

/**
 * 确保 captcha_logs 表存在
 */

/**
 * 确保 point_histories 表存在
 */
export async function ensurePointHistoriesTable() {
  const db = await getDb();

  try {
    const checkTable = await db.execute(`
      SELECT table_name FROM information_schema.tables WHERE table_name = 'point_histories'
    `);

    if (checkTable.rows.length === 0) {
      console.log('point_histories 表不存在，正在创建...');
      await db.execute(`
        CREATE TABLE point_histories (
          id SERIAL PRIMARY KEY,
          user_id INTEGER NOT NULL,
          points INTEGER NOT NULL,
          type VARCHAR(20) NOT NULL,
          reason TEXT,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
      `);
      await db.execute(`CREATE INDEX idx_point_histories_user_id ON point_histories(user_id)`);
      await db.execute(`CREATE INDEX idx_point_histories_type ON point_histories(type)`);
      console.log('point_histories 表创建成功');
    }
  } catch (error) {
    console.error('确保 point_histories 表存在时出错:', error);
    throw error;
  }
}

/**
 * 确保 captcha_logs 表存在
 */

/**
 * 确保 rewards 表存在
 */
export async function ensureRewardsTable() {
  const db = await getDb();

  try {
    const checkTable = await db.execute(`
      SELECT table_name FROM information_schema.tables WHERE table_name = 'rewards'
    `);

    if (checkTable.rows.length === 0) {
      console.log('rewards 表不存在，正在创建...');
      await db.execute(`
        CREATE TABLE rewards (
          id SERIAL PRIMARY KEY,
          period_type VARCHAR(20) NOT NULL,
          period_start TIMESTAMP NOT NULL,
          period_end TIMESTAMP NOT NULL,
          rank INTEGER NOT NULL,
          reward_type VARCHAR(20) NOT NULL,
          reward_value TEXT NOT NULL,
          is_active BOOLEAN DEFAULT TRUE,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
      `);
      console.log('rewards 表创建成功');
    }
  } catch (error) {
    console.error('确保 rewards 表存在时出错:', error);
    throw error;
  }
}

/**
 * 确保 captcha_logs 表存在
 */

/**
 * 确保 reward_histories 表存在
 */
export async function ensureRewardHistoriesTable() {
  const db = await getDb();

  try {
    const checkTable = await db.execute(`
      SELECT table_name FROM information_schema.tables WHERE table_name = 'reward_histories'
    `);

    if (checkTable.rows.length === 0) {
      console.log('reward_histories 表不存在，正在创建...');
      await db.execute(`
        CREATE TABLE reward_histories (
          id SERIAL PRIMARY KEY,
          user_id INTEGER NOT NULL,
          reward_id INTEGER NOT NULL,
          period_type VARCHAR(20) NOT NULL,
          period_start TIMESTAMP NOT NULL,
          period_end TIMESTAMP NOT NULL,
          rank INTEGER NOT NULL,
          reward_type VARCHAR(20) NOT NULL,
          reward_value TEXT NOT NULL,
          points_awarded INTEGER DEFAULT 0,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
      `);
      console.log('reward_histories 表创建成功');
    }
  } catch (error) {
    console.error('确保 reward_histories 表存在时出错:', error);
    throw error;
  }
}

/**
 * 确保 captcha_logs 表存在
 */

/**
 * 确保 tasks 表存在
 */
export async function ensureTasksTable() {
  const db = await getDb();

  try {
    const checkTable = await db.execute(`
      SELECT table_name FROM information_schema.tables WHERE table_name = 'tasks'
    `);

    if (checkTable.rows.length === 0) {
      console.log('tasks 表不存在，正在创建...');
      await db.execute(`
        CREATE TABLE tasks (
          id SERIAL PRIMARY KEY,
          title VARCHAR(255) NOT NULL,
          description TEXT NOT NULL,
          reward INTEGER NOT NULL,
          ai_prompt TEXT NOT NULL,
          is_active BOOLEAN DEFAULT TRUE,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
      `);
      console.log('tasks 表创建成功');
    } else {
      // 检查 reward 列是否存在（用于从 reward_points 迁移）
      const checkReward = await db.execute(`
        SELECT column_name FROM information_schema.columns
        WHERE table_name = 'tasks' AND column_name = 'reward'
      `);

      if (checkReward.rows.length === 0) {
        console.log('tasks 表缺少 reward 列，正在添加...');
        // 检查是否有 reward_points 列
        const checkRewardPoints = await db.execute(`
          SELECT column_name FROM information_schema.columns
          WHERE table_name = 'tasks' AND column_name = 'reward_points'
        `);

        if (checkRewardPoints.rows.length > 0) {
          // 从 reward_points 列迁移数据到 reward 列
          await db.execute(`ALTER TABLE tasks RENAME COLUMN reward_points TO reward`);
          console.log('reward 列添加成功，已从 reward_points 列迁移数据');
        } else {
          await db.execute(`ALTER TABLE tasks ADD COLUMN reward INTEGER NOT NULL DEFAULT 0`);
          console.log('reward 列添加成功');
        }
      }
    }
  } catch (error) {
    console.error('确保 tasks 表存在时出错:', error);
    throw error;
  }
}

/**
 * 确保 captcha_logs 表存在
 */

/**
 * 确保 task_submissions 表存在
 */
export async function ensureTaskSubmissionsTable() {
  const db = await getDb();

  try {
    const checkTable = await db.execute(`
      SELECT table_name FROM information_schema.tables WHERE table_name = 'task_submissions'
    `);

    if (checkTable.rows.length === 0) {
      console.log('task_submissions 表不存在，正在创建...');
      await db.execute(`
        CREATE TABLE task_submissions (
          id SERIAL PRIMARY KEY,
          task_id INTEGER NOT NULL,
          user_id INTEGER NOT NULL,
          images TEXT[] NOT NULL,
          status VARCHAR(20) NOT NULL DEFAULT 'pending',
          ai_review_result TEXT,
          ai_review_reason TEXT,
          reviewed_at TIMESTAMP,
          reviewed_by VARCHAR(20),
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
      `);
      await db.execute(`CREATE INDEX idx_task_submissions_task_id ON task_submissions(task_id)`);
      await db.execute(`CREATE INDEX idx_task_submissions_user_id ON task_submissions(user_id)`);
      await db.execute(`CREATE INDEX idx_task_submissions_status ON task_submissions(status)`);
      console.log('task_submissions 表创建成功');
    }
  } catch (error) {
    console.error('确保 task_submissions 表存在时出错:', error);
    throw error;
  }
}

/**
 * 确保 captcha_logs 表存在
 */

/**
 * 确保 user_task_failures 表存在
 */
export async function ensureUserTaskFailuresTable() {
  const db = await getDb();

  try {
    const checkTable = await db.execute(`
      SELECT table_name FROM information_schema.tables WHERE table_name = 'user_task_failures'
    `);

    if (checkTable.rows.length === 0) {
      console.log('user_task_failures 表不存在，正在创建...');
      await db.execute(`
        CREATE TABLE user_task_failures (
          id SERIAL PRIMARY KEY,
          user_id INTEGER NOT NULL,
          task_id INTEGER NOT NULL,
          failure_count INTEGER DEFAULT 1,
          is_banned BOOLEAN DEFAULT FALSE,
          last_failure_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          UNIQUE(user_id, task_id)
        )
      `);
      await db.execute(`CREATE INDEX idx_user_task_failures_user_id ON user_task_failures(user_id)`);
      console.log('user_task_failures 表创建成功');
    }
  } catch (error) {
    console.error('确保 user_task_failures 表存在时出错:', error);
    throw error;
  }
}

/**
 * 确保 captcha_logs 表存在
 */

/**
 * 确保 submitted_image_hashes 表存在（用于防刷机制）
 */
export async function ensureSubmittedImageHashesTable() {
  const db = await getDb();

  try {
    const checkTable = await db.execute(`
      SELECT table_name FROM information_schema.tables WHERE table_name = 'submitted_image_hashes'
    `);

    if (checkTable.rows.length === 0) {
      console.log('submitted_image_hashes 表不存在，正在创建...');
      await db.execute(`
        CREATE TABLE submitted_image_hashes (
          id SERIAL PRIMARY KEY,
          user_id INTEGER NOT NULL,
          image_hash TEXT NOT NULL,
          perceptual_hash TEXT,
          task_id INTEGER,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          UNIQUE(user_id, image_hash)
        )
      `);
      await db.execute(`CREATE INDEX idx_submitted_image_hashes_user_id ON submitted_image_hashes(user_id)`);
      await db.execute(`CREATE INDEX idx_submitted_image_hashes_image_hash ON submitted_image_hashes(image_hash)`);
      await db.execute(`CREATE INDEX idx_submitted_image_hashes_task_id ON submitted_image_hashes(task_id)`);
      await db.execute(`CREATE INDEX idx_submitted_image_hashes_perceptual_hash ON submitted_image_hashes(perceptual_hash)`);
      console.log('submitted_image_hashes 表创建成功');
    } else {
      // 检查 perceptual_hash 列是否存在
      const checkColumn = await db.execute(`
        SELECT column_name FROM information_schema.columns
        WHERE table_name = 'submitted_image_hashes' AND column_name = 'perceptual_hash'
      `);

      if (checkColumn.rows.length === 0) {
        console.log('submitted_image_hashes 表缺少 perceptual_hash 列，正在添加...');
        await db.execute(`ALTER TABLE submitted_image_hashes ADD COLUMN perceptual_hash TEXT`);
        await db.execute(`CREATE INDEX idx_submitted_image_hashes_perceptual_hash ON submitted_image_hashes(perceptual_hash)`);
        console.log('perceptual_hash 列添加成功');
      }
    }
  } catch (error) {
    console.error('确保 submitted_image_hashes 表存在时出错:', error);
    throw error;
  }
}

/**
 * 确保 captcha_logs 表存在
 */

/**
 * 确保 comment_penalties 表存在（用于禁言榜处罚记录）
 */
export async function ensureCommentPenaltiesTable() {
  const db = await getDb();

  try {
    const checkTable = await db.execute(`
      SELECT table_name FROM information_schema.tables WHERE table_name = 'comment_penalties'
    `);

    if (checkTable.rows.length === 0) {
      console.log('comment_penalties 表不存在，正在创建...');
      await db.execute(`
        CREATE TABLE comment_penalties (
          id SERIAL PRIMARY KEY,
          from_user_id INTEGER NOT NULL,
          to_user_id INTEGER NOT NULL,
          comment_id INTEGER NOT NULL,
          reason TEXT NOT NULL,
          ai_review_result TEXT,
          ai_review_reason TEXT,
          additional_minutes INTEGER NOT NULL,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          UNIQUE(from_user_id, to_user_id)
        )
      `);
      await db.execute(`CREATE INDEX idx_comment_penalties_from_user_id ON comment_penalties(from_user_id)`);
      await db.execute(`CREATE INDEX idx_comment_penalties_to_user_id ON comment_penalties(to_user_id)`);
      await db.execute(`CREATE INDEX idx_comment_penalties_comment_id ON comment_penalties(comment_id)`);
      console.log('comment_penalties 表创建成功');
    }
  } catch (error) {
    console.error('确保 comment_penalties 表存在时出错:', error);
    throw error;
  }
}

/**
 * 确保 captcha_logs 表存在
 */

/**
 * 确保 admin_notification_settings 表存在（管理员通知设置）
 */
export async function ensureAdminNotificationSettingsTable() {
  const db = await getDb();

  try {
    const checkTable = await db.execute(`
      SELECT table_name FROM information_schema.tables WHERE table_name = 'admin_notification_settings'
    `);

    if (checkTable.rows.length === 0) {
      console.log('admin_notification_settings 表不存在，正在创建...');
      await db.execute(`
        CREATE TABLE admin_notification_settings (
          id SERIAL PRIMARY KEY,
          user_id INTEGER NOT NULL UNIQUE,
          email VARCHAR(255) NOT NULL,
          order_notifications BOOLEAN DEFAULT true,
          task_review_notifications BOOLEAN DEFAULT true,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
      `);
      await db.execute(`CREATE INDEX idx_admin_notification_settings_user_id ON admin_notification_settings(user_id)`);
      console.log('admin_notification_settings 表创建成功');
    }
  } catch (error) {
    console.error('确保 admin_notification_settings 表存在时出错:', error);
    throw error;
  }
}

/**
 * 确保 captcha_logs 表存在
 */

/**
 * 确保 system_config 表存在（系统配置）
 */
export async function ensureSystemConfigTable() {
  const db = await getDb();

  try {
    const checkTable = await db.execute(`
      SELECT table_name FROM information_schema.tables WHERE table_name = 'system_config'
    `);

    if (checkTable.rows.length === 0) {
      console.log('system_config 表不存在，正在创建...');
      await db.execute(`
        CREATE TABLE system_config (
          id SERIAL PRIMARY KEY,
          config_key VARCHAR(100) NOT NULL UNIQUE,
          config_value TEXT NOT NULL,
          description TEXT,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
      `);
      await db.execute(`CREATE INDEX idx_system_config_key ON system_config(config_key)`);
      console.log('system_config 表创建成功');

      // 插入默认配置
      const defaultConfigs = [
        { key: 'maintenance_mode', value: 'false', desc: '维护模式（显示维护中）' },
        { key: 'registration_enabled', value: 'true', desc: '是否允许注册' },
        { key: 'login_enabled', value: 'true', desc: '是否允许登录' },
        { key: 'leaderboard_enabled', value: 'true', desc: '是否显示排行榜' },
        { key: 'news_enabled', value: 'true', desc: '是否显示新闻' },
        { key: 'store_enabled', value: 'true', desc: '是否显示商店' },
        { key: 'admin_panel_enabled', value: 'true', desc: '是否显示管理员面板' },
        { key: 'product_review_enabled', value: 'true', desc: '是否开启商品审核' },
        { key: 'task_manual_review_enabled', value: 'true', desc: '是否开启任务人工审核' },
        { key: 'task_ai_review_enabled', value: 'true', desc: '是否开启任务AI审核' },
        { key: 'comment_ai_review_enabled', value: 'true', desc: '是否开启评论AI审核' },
        { key: 'ph_enabled', value: 'false', desc: '是否开启人机验证（Prove Humanity）' },
      ];

      for (const config of defaultConfigs) {
        await db.execute(`
          INSERT INTO system_config (config_key, config_value, description)
          VALUES ('${config.key}', '${config.value}', '${config.desc}')
        `);
      }
      console.log('默认系统配置插入成功');
    }
  } catch (error) {
    console.error('确保 system_config 表存在时出错:', error);
    throw error;
  }
}

/**
 * 确保 captcha_logs 表存在
 */
export async function ensureCaptchaLogsTable() {
  const db = await getDb();

  try {
    const checkTable = await db.execute(`
      SELECT table_name FROM information_schema.tables WHERE table_name = 'captcha_logs'
    `);

    if (checkTable.rows.length === 0) {
      console.log('captcha_logs 表不存在，正在创建...');
      await db.execute(`
        CREATE TABLE captcha_logs (
          id SERIAL PRIMARY KEY,
          email VARCHAR(255) NOT NULL,
          success BOOLEAN NOT NULL,
          captcha_type VARCHAR(50),
          created_at TIMESTAMP DEFAULT NOW()
        )
      `);
      await db.execute(`CREATE INDEX idx_captcha_logs_email ON captcha_logs(email)`);
      console.log('captcha_logs 表创建成功');
    }
  } catch (error) {
    console.error('确保 captcha_logs 表存在时出错:', error);
    throw error;
  }
}

/**
 * 确保 invitation_codes 表存在（邀请码表）
 */
export async function ensureInvitationCodesTable() {
  const db = await getDb();

  try {
    const checkTable = await db.execute(`
      SELECT table_name FROM information_schema.tables WHERE table_name = 'invitation_codes'
    `);

    if (checkTable.rows.length === 0) {
      console.log('invitation_codes 表不存在，正在创建...');
      await db.execute(`
        CREATE TABLE invitation_codes (
          id SERIAL PRIMARY KEY,
          user_id INTEGER NOT NULL UNIQUE,
          code VARCHAR(20) NOT NULL UNIQUE,
          invite_count INTEGER DEFAULT 0,
          created_at TIMESTAMP DEFAULT NOW()
        )
      `);
      await db.execute(`CREATE INDEX idx_invitation_codes_user_id ON invitation_codes(user_id)`);
      console.log('invitation_codes 表创建成功');
    }
  } catch (error) {
    console.error('确保 invitation_codes 表存在时出错:', error);
    throw error;
  }
}

/**
 * 确保 invitation_bind_records 表存在（邀请绑定记录表）
 */
export async function ensureInvitationBindRecordsTable() {
  const db = await getDb();

  try {
    const checkTable = await db.execute(`
      SELECT table_name FROM information_schema.tables WHERE table_name = 'invitation_bind_records'
    `);

    if (checkTable.rows.length === 0) {
      console.log('invitation_bind_records 表不存在，正在创建...');
      await db.execute(`
        CREATE TABLE invitation_bind_records (
          id SERIAL PRIMARY KEY,
          inviter_id INTEGER NOT NULL,
          invitee_id INTEGER NOT NULL UNIQUE,
          invitation_code VARCHAR(20) NOT NULL,
          bind_time TIMESTAMP DEFAULT NOW()
        )
      `);
      await db.execute(`CREATE INDEX idx_invitation_bind_records_inviter_id ON invitation_bind_records(inviter_id)`);
      await db.execute(`CREATE INDEX idx_invitation_bind_records_invitee_id ON invitation_bind_records(invitee_id)`);
      console.log('invitation_bind_records 表创建成功');
    }
  } catch (error) {
    console.error('确保 invitation_bind_records 表存在时出错:', error);
    throw error;
  }
}

/**
 * 确保 invitation_milestones 表存在（邀请里程碑表）
 */
export async function ensureInvitationMilestonesTable() {
  const db = await getDb();

  try {
    const checkTable = await db.execute(`
      SELECT table_name FROM information_schema.tables WHERE table_name = 'invitation_milestones'
    `);

    if (checkTable.rows.length === 0) {
      console.log('invitation_milestones 表不存在，正在创建...');
      await db.execute(`
        CREATE TABLE invitation_milestones (
          id SERIAL PRIMARY KEY,
          user_id INTEGER NOT NULL,
          invite_count INTEGER NOT NULL,
          lottery_bonus INTEGER NOT NULL DEFAULT 0,
          achieved_at TIMESTAMP DEFAULT NOW(),
          UNIQUE(user_id, invite_count)
        )
      `);
      await db.execute(`CREATE INDEX idx_invitation_milestones_user_id ON invitation_milestones(user_id)`);
      console.log('invitation_milestones 表创建成功');
    }
  } catch (error) {
    console.error('确保 invitation_milestones 表存在时出错:', error);
    throw error;
  }
}

/**
 * 确保 user_lottery_info 表存在（用户抽奖信息表）
 */
export async function ensureUserLotteryInfoTable() {
  const db = await getDb();

  try {
    const checkTable = await db.execute(`
      SELECT table_name FROM information_schema.tables WHERE table_name = 'user_lottery_info'
    `);

    if (checkTable.rows.length === 0) {
      console.log('user_lottery_info 表不存在，正在创建...');
      await db.execute(`
        CREATE TABLE user_lottery_info (
          id SERIAL PRIMARY KEY,
          user_id INTEGER NOT NULL UNIQUE,
          lottery_times INTEGER NOT NULL DEFAULT 0,
          updated_at TIMESTAMP DEFAULT NOW()
        )
      `);
      await db.execute(`CREATE INDEX idx_user_lottery_info_user_id ON user_lottery_info(user_id)`);
      console.log('user_lottery_info 表创建成功');
    }
  } catch (error) {
    console.error('确保 user_lottery_info 表存在时出错:', error);
    throw error;
  }
}

/**
 * 确保 lottery_records 表存在（抽奖记录表）
 */
export async function ensureLotteryRecordsTable() {
  const db = await getDb();

  try {
    const checkTable = await db.execute(`
      SELECT table_name FROM information_schema.tables WHERE table_name = 'lottery_records'
    `);

    if (checkTable.rows.length === 0) {
      console.log('lottery_records 表不存在，正在创建...');
      await db.execute(`
        CREATE TABLE lottery_records (
          id SERIAL PRIMARY KEY,
          user_id INTEGER NOT NULL,
          prize VARCHAR(100) NOT NULL,
          prize_amount INTEGER NOT NULL DEFAULT 0,
          created_at TIMESTAMP DEFAULT NOW()
        )
      `);
      await db.execute(`CREATE INDEX idx_lottery_records_user_id ON lottery_records(user_id)`);
      console.log('lottery_records 表创建成功');
    }
  } catch (error) {
    console.error('确保 lottery_records 表存在时出错:', error);
    throw error;
  }
}

/**
 * 确保 popups 表存在
 */
export async function ensurePopupsTable() {
  const db = await getDb();

  try {
    const checkTable = await db.execute(`
      SELECT table_name FROM information_schema.tables WHERE table_name = 'popups'
    `);

    if (checkTable.rows.length === 0) {
      console.log('popups 表不存在，正在创建...');
      await db.execute(`
        CREATE TABLE popups (
          id SERIAL PRIMARY KEY,
          title VARCHAR(255) NOT NULL,
          content TEXT NOT NULL,
          content_type VARCHAR(20) DEFAULT 'text',
          type VARCHAR(20) DEFAULT 'info',
          is_active BOOLEAN DEFAULT TRUE,
          show_once BOOLEAN DEFAULT FALSE,
          start_time TIMESTAMP,
          end_time TIMESTAMP,
          priority INTEGER DEFAULT 0,
          created_at TIMESTAMP DEFAULT NOW(),
          updated_at TIMESTAMP DEFAULT NOW(),
          created_by INTEGER
        )
      `);
      await db.execute(`CREATE INDEX idx_popups_is_active ON popups(is_active)`);
      await db.execute(`CREATE INDEX idx_popups_priority ON popups(priority DESC)`);
      console.log('popups 表创建成功');
    }
  } catch (error) {
    console.error('确保 popups 表存在时出错:', error);
    throw error;
  }
}

/**
 * 确保 popup_views 表存在（记录用户已查看的弹窗）
 */
export async function ensurePopupViewsTable() {
  const db = await getDb();

  try {
    const checkTable = await db.execute(`
      SELECT table_name FROM information_schema.tables WHERE table_name = 'popup_views'
    `);

    if (checkTable.rows.length === 0) {
      console.log('popup_views 表不存在，正在创建...');
      await db.execute(`
        CREATE TABLE popup_views (
          id SERIAL PRIMARY KEY,
          popup_id INTEGER NOT NULL,
          user_id INTEGER NOT NULL,
          viewed_at TIMESTAMP DEFAULT NOW(),
          UNIQUE(popup_id, user_id)
        )
      `);
      await db.execute(`CREATE INDEX idx_popup_views_user_id ON popup_views(user_id)`);
      await db.execute(`CREATE INDEX idx_popup_views_popup_id ON popup_views(popup_id)`);
      console.log('popup_views 表创建成功');
    }
  } catch (error) {
    console.error('确保 popup_views 表存在时出错:', error);
    throw error;
  }
}

/**
 * 确保 notifications 表存在（用户通知）
 */
export async function ensureNotificationsTable() {
  const db = await getDb();

  try {
    const checkTable = await db.execute(`
      SELECT table_name FROM information_schema.tables WHERE table_name = 'notifications'
    `);

    if (checkTable.rows.length === 0) {
      console.log('notifications 表不存在，正在创建...');
      await db.execute(`
        CREATE TABLE notifications (
          id SERIAL PRIMARY KEY,
          user_id INTEGER NOT NULL,
          type VARCHAR(20) NOT NULL,
          content TEXT NOT NULL,
          post_id INTEGER,
          is_read BOOLEAN DEFAULT FALSE,
          created_at TIMESTAMP DEFAULT NOW()
        )
      `);
      await db.execute(`CREATE INDEX idx_notifications_user_id ON notifications(user_id)`);
      await db.execute(`CREATE INDEX idx_notifications_is_read ON notifications(is_read)`);
      await db.execute(`CREATE INDEX idx_notifications_created_at ON notifications(created_at DESC)`);
      console.log('notifications 表创建成功');
    }
  } catch (error) {
    console.error('确保 notifications 表存在时出错:', error);
    throw error;
  }
}



/**
 * 确保 posts 表存在
 */
export async function ensurePostsTable() {
  const db = await getDb();

  try {
    const checkTable = await db.execute(`
      SELECT table_name FROM information_schema.tables WHERE table_name = 'posts'
    `);

    if (checkTable.rows.length === 0) {
      console.log('posts 表不存在，正在创建...');
      await db.execute(`
        CREATE TABLE posts (
          id SERIAL PRIMARY KEY,
          user_id INTEGER NOT NULL,
          category_id INTEGER NOT NULL,
          channel_id INTEGER,
          title VARCHAR(200) NOT NULL,
          content TEXT NOT NULL,
          likes INTEGER DEFAULT 0,
          comments_count INTEGER DEFAULT 0,
          status VARCHAR(20) DEFAULT 'pending',
          reject_reason TEXT,
          image_key TEXT,
          pinned BOOLEAN DEFAULT FALSE,
          is_featured BOOLEAN DEFAULT FALSE,
          link_recognition BOOLEAN DEFAULT TRUE,
          link_settings TEXT DEFAULT '{}',
          custom_config TEXT,
          ai_summary TEXT,
          created_at TIMESTAMP DEFAULT NOW(),
          updated_at TIMESTAMP DEFAULT NOW()
        )
      `);
      await db.execute(`CREATE INDEX idx_posts_user_id ON posts(user_id)`);
      await db.execute(`CREATE INDEX idx_posts_status ON posts(status)`);
      await db.execute(`CREATE INDEX idx_posts_created_at ON posts(created_at DESC)`);
      await db.execute(`CREATE INDEX idx_posts_channel_id ON posts(channel_id)`);
      console.log('posts 表创建成功');
    } else {
      // 检查 status 列是否存在
      const checkStatus = await db.execute(`
        SELECT column_name FROM information_schema.columns
        WHERE table_name = 'posts' AND column_name = 'status'
      `);

      if (checkStatus.rows.length === 0) {
        console.log('posts 表缺少 status 列，正在添加...');
        await db.execute(`ALTER TABLE posts ADD COLUMN status VARCHAR(20) DEFAULT 'pending'`);
        console.log('status 列添加成功');
      }

      // 检查 reject_reason 列是否存在
      const checkRejectReason = await db.execute(`
        SELECT column_name FROM information_schema.columns
        WHERE table_name = 'posts' AND column_name = 'reject_reason'
      `);

      if (checkRejectReason.rows.length === 0) {
        console.log('posts 表缺少 reject_reason 列，正在添加...');
        await db.execute(`ALTER TABLE posts ADD COLUMN reject_reason TEXT`);
        console.log('reject_reason 列添加成功');
      }

      // 检查 image_key 列是否存在
      const checkImageKey = await db.execute(`
        SELECT column_name FROM information_schema.columns
        WHERE table_name = 'posts' AND column_name = 'image_key'
      `);

      if (checkImageKey.rows.length === 0) {
        console.log('posts 表缺少 image_key 列，正在添加...');
        await db.execute(`ALTER TABLE posts ADD COLUMN image_key TEXT`);
        console.log('image_key 列添加成功');
      }

      // 检查 pinned 列是否存在
      const checkIsPinned = await db.execute(`
        SELECT column_name FROM information_schema.columns
        WHERE table_name = 'posts' AND column_name = 'pinned'
      `);

      if (checkIsPinned.rows.length === 0) {
        console.log('posts 表缺少 pinned 列，正在添加...');
        await db.execute(`ALTER TABLE posts ADD COLUMN pinned BOOLEAN DEFAULT FALSE`);
        console.log('pinned 列添加成功');
      }

      // 检查 is_featured 列是否存在
      const checkIsFeatured = await db.execute(`
        SELECT column_name FROM information_schema.columns
        WHERE table_name = 'posts' AND column_name = 'is_featured'
      `);

      if (checkIsFeatured.rows.length === 0) {
        console.log('posts 表缺少 is_featured 列，正在添加...');
        await db.execute(`ALTER TABLE posts ADD COLUMN is_featured BOOLEAN DEFAULT FALSE`);
        console.log('is_featured 列添加成功');
      }

      // 检查 link_recognition 列是否存在
      const checkLinkRecognition = await db.execute(`
        SELECT column_name FROM information_schema.columns
        WHERE table_name = 'posts' AND column_name = 'link_recognition'
      `);

      if (checkLinkRecognition.rows.length === 0) {
        console.log('posts 表缺少 link_recognition 列，正在添加...');
        await db.execute(`ALTER TABLE posts ADD COLUMN link_recognition BOOLEAN DEFAULT TRUE`);
        console.log('link_recognition 列添加成功');
      }

      // 检查 link_settings 列是否存在（存储每个链接的识别状态）
      const checkLinkSettings = await db.execute(`
        SELECT column_name FROM information_schema.columns
        WHERE table_name = 'posts' AND column_name = 'link_settings'
      `);

      if (checkLinkSettings.rows.length === 0) {
        console.log('posts 表缺少 link_settings 列，正在添加...');
        await db.execute(`ALTER TABLE posts ADD COLUMN link_settings TEXT DEFAULT '{}'`);
        console.log('link_settings 列添加成功');
      }

      // 检查 custom_config 列是否存在（存储自定义界面配置）
      const checkCustomConfig = await db.execute(`
        SELECT column_name FROM information_schema.columns
        WHERE table_name = 'posts' AND column_name = 'custom_config'
      `);

      if (checkCustomConfig.rows.length === 0) {
        console.log('posts 表缺少 custom_config 列，正在添加...');
        await db.execute(`ALTER TABLE posts ADD COLUMN custom_config TEXT`);
        console.log('custom_config 列添加成功');
      }

      // 检查 channel_id 列是否存在（频道ID）
      const checkChannelId = await db.execute(`
        SELECT column_name FROM information_schema.columns
        WHERE table_name = 'posts' AND column_name = 'channel_id'
      `);

      if (checkChannelId.rows.length === 0) {
        console.log('posts 表缺少 channel_id 列，正在添加...');
        await db.execute(`ALTER TABLE posts ADD COLUMN channel_id INTEGER`);
        console.log('channel_id 列添加成功');
      }

      // 检查 ai_summary 列是否存在（AI总结内容）
      const checkAiSummary = await db.execute(`
        SELECT column_name FROM information_schema.columns
        WHERE table_name = 'posts' AND column_name = 'ai_summary'
      `);

      if (checkAiSummary.rows.length === 0) {
        console.log('posts 表缺少 ai_summary 列，正在添加...');
        await db.execute(`ALTER TABLE posts ADD COLUMN ai_summary TEXT`);
        console.log('ai_summary 列添加成功');
      }

      // 检查 location 列是否存在（位置信息）
      const checkLocation = await db.execute(`
        SELECT column_name FROM information_schema.columns
        WHERE table_name = 'posts' AND column_name = 'location'
      `);

      if (checkLocation.rows.length === 0) {
        console.log('posts 表缺少 location 列，正在添加...');
        await db.execute(`ALTER TABLE posts ADD COLUMN location VARCHAR(200)`);
        console.log('location 列添加成功');
      }

      // 检查 latitude 列是否存在（纬度）
      const checkLatitude = await db.execute(`
        SELECT column_name FROM information_schema.columns
        WHERE table_name = 'posts' AND column_name = 'latitude'
      `);

      if (checkLatitude.rows.length === 0) {
        console.log('posts 表缺少 latitude 列，正在添加...');
        await db.execute(`ALTER TABLE posts ADD COLUMN latitude DECIMAL(10, 8)`);
        console.log('latitude 列添加成功');
      }

      // 检查 longitude 列是否存在（经度）
      const checkLongitude = await db.execute(`
        SELECT column_name FROM information_schema.columns
        WHERE table_name = 'posts' AND column_name = 'longitude'
      `);

      if (checkLongitude.rows.length === 0) {
        console.log('posts 表缺少 longitude 列，正在添加...');
        await db.execute(`ALTER TABLE posts ADD COLUMN longitude DECIMAL(11, 8)`);
        console.log('longitude 列添加成功');
      }

      // 检查 post_type 列是否存在（帖子类型：post/video/poll）
      const checkPostType = await db.execute(`
        SELECT column_name FROM information_schema.columns
        WHERE table_name = 'posts' AND column_name = 'post_type'
      `);

      if (checkPostType.rows.length === 0) {
        console.log('posts 表缺少 post_type 列，正在添加...');
        await db.execute(`ALTER TABLE posts ADD COLUMN post_type VARCHAR(20) DEFAULT 'post'`);
        console.log('post_type 列添加成功');
      }

      // 修复序列：确保自增序列与实际最大ID同步
      try {
        console.log('正在修复 posts 表的序列...');
        await db.execute(`
          SELECT setval(
            pg_get_serial_sequence('posts', 'id'),
            COALESCE((SELECT MAX(id) FROM posts), 0) + 1,
            false
          )
        `);
        console.log('posts 表序列修复成功');
      } catch (seqError) {
        console.log('posts 表序列修复跳过（可能序列已正常）');
      }
    }
  } catch (error) {
    console.error('确保 posts 表存在时出错:', error);
    throw error;
  }
}

/**
 * 确保 moderators 表存在（审核员表）
 */
export async function ensureModeratorsTable() {
  const db = await getDb();

  try {
    const checkTable = await db.execute(`
      SELECT table_name FROM information_schema.tables WHERE table_name = 'moderators'
    `);

    if (checkTable.rows.length === 0) {
      console.log('moderators 表不存在，正在创建...');
      await db.execute(`
        CREATE TABLE moderators (
          id SERIAL PRIMARY KEY,
          user_id INTEGER NOT NULL,
          user_email VARCHAR(255) NOT NULL,
          created_at TIMESTAMP DEFAULT NOW(),
          created_by INTEGER NOT NULL,
          UNIQUE(user_id)
        )
      `);
      await db.execute(`CREATE INDEX idx_moderators_user_id ON moderators(user_id)`);
      console.log('moderators 表创建成功');
    }
  } catch (error) {
    console.error('确保 moderators 表存在时出错:', error);
    throw error;
  }
}

/**
 * 确保 post_images 表存在（帖子图片表）
 */
export async function ensurePostImagesTable() {
  const db = await getDb();

  try {
    const checkTable = await db.execute(`
      SELECT table_name FROM information_schema.tables WHERE table_name = 'post_images'
    `);

    if (checkTable.rows.length === 0) {
      console.log('post_images 表不存在，正在创建...');
      await db.execute(`
        CREATE TABLE post_images (
          id SERIAL PRIMARY KEY,
          post_id INTEGER NOT NULL,
          image_key VARCHAR(255) NOT NULL,
          image_url TEXT,
          display_order INTEGER DEFAULT 0,
          created_at TIMESTAMP DEFAULT NOW(),
          FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE
        )
      `);
      await db.execute(`CREATE INDEX idx_post_images_post_id ON post_images(post_id)`);
      await db.execute(`CREATE INDEX idx_post_images_display_order ON post_images(display_order)`);
      console.log('post_images 表创建成功');
    }
  } catch (error) {
    console.error('确保 post_images 表存在时出错:', error);
    throw error;
  }
}

/**
 * 确保 post_tips 表存在（帖子打赏表）
 */
export async function ensurePostTipsTable() {
  const db = await getDb();

  try {
    const checkTable = await db.execute(`
      SELECT table_name FROM information_schema.tables WHERE table_name = 'post_tips'
    `);

    if (checkTable.rows.length === 0) {
      console.log('post_tips 表不存在，正在创建...');
      await db.execute(`
        CREATE TABLE post_tips (
          id SERIAL PRIMARY KEY,
          post_id INTEGER NOT NULL,
          tipper_id INTEGER NOT NULL,
          author_id INTEGER NOT NULL,
          amount DECIMAL(10, 2) NOT NULL,
          message TEXT,
          created_at TIMESTAMP DEFAULT NOW(),
          FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE,
          FOREIGN KEY (tipper_id) REFERENCES users(id),
          FOREIGN KEY (author_id) REFERENCES users(id)
        )
      `);
      await db.execute(`CREATE INDEX idx_post_tips_post_id ON post_tips(post_id)`);
      await db.execute(`CREATE INDEX idx_post_tips_tipper_id ON post_tips(tipper_id)`);
      await db.execute(`CREATE INDEX idx_post_tips_author_id ON post_tips(author_id)`);
      console.log('post_tips 表创建成功');
    }
  } catch (error) {
    console.error('确保 post_tips 表存在时出错:', error);
    throw error;
  }
}


/**
 * 确保 user_sign_ins 表存在（用户签到记录）
 */
export async function ensureUserSignInsTable() {
  const db = await getDb();

  try {
    const checkTable = await db.execute(`
      SELECT table_name FROM information_schema.tables WHERE table_name = 'user_sign_ins'
    `);

    if (checkTable.rows.length === 0) {
      console.log('user_sign_ins 表不存在，正在创建...');
      await db.execute(`
        CREATE TABLE user_sign_ins (
          id SERIAL PRIMARY KEY,
          user_id INTEGER NOT NULL,
          sign_in_date DATE NOT NULL,
          consecutive_days INTEGER NOT NULL DEFAULT 1,
          experience_gained INTEGER NOT NULL DEFAULT 3,
          bonus_experience INTEGER NOT NULL DEFAULT 0,
          bonus_reason TEXT,
          created_at TIMESTAMP DEFAULT NOW(),
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
          UNIQUE(user_id, sign_in_date)
        )
      `);
      await db.execute(`CREATE INDEX idx_user_sign_ins_user_id ON user_sign_ins(user_id)`);
      await db.execute(`CREATE INDEX idx_user_sign_ins_date ON user_sign_ins(sign_in_date)`);
      console.log('user_sign_ins 表创建成功');
    }
  } catch (error) {
    console.error('确保 user_sign_ins 表存在时出错:', error);
    throw error;
  }
}

/**
 * 确保 online_users 表存在（在线用户心跳表）
 */
export async function ensureOnlineUsersTable() {
  const db = await getDb();

  try {
    const checkTable = await db.execute(`
      SELECT table_name FROM information_schema.tables WHERE table_name = 'online_users'
    `);

    if (checkTable.rows.length === 0) {
      console.log('online_users 表不存在，正在创建...');
      await db.execute(`
        CREATE TABLE online_users (
          id SERIAL PRIMARY KEY,
          user_id INTEGER NOT NULL,
          last_heartbeat TIMESTAMP NOT NULL DEFAULT NOW(),
          user_agent TEXT,
          ip_address TEXT,
          created_at TIMESTAMP DEFAULT NOW(),
          UNIQUE(user_id)
        )
      `);
      await db.execute(`CREATE INDEX IF NOT EXISTS idx_online_users_heartbeat ON online_users(last_heartbeat)`);
      await db.execute(`CREATE INDEX IF NOT EXISTS idx_online_users_user ON online_users(user_id)`);
      console.log('online_users 表创建成功');
    }
  } catch (error) {
    console.error('确保 online_users 表存在时出错:', error);
    throw error;
  }
}

/**
 * 确保 post_views 表存在（帖子已读记录表）
 */
export async function ensurePostViewsTable() {
  const db = await getDb();

  try {
    const checkTable = await db.execute(`
      SELECT table_name FROM information_schema.tables WHERE table_name = 'post_views'
    `);

    if (checkTable.rows.length === 0) {
      console.log('post_views 表不存在，正在创建...');
      await db.execute(`
        CREATE TABLE post_views (
          id SERIAL PRIMARY KEY,
          post_id INTEGER NOT NULL,
          user_id INTEGER NOT NULL,
          viewed_at TIMESTAMP NOT NULL DEFAULT NOW(),
          UNIQUE(post_id, user_id)
        )
      `);
      await db.execute(`CREATE INDEX IF NOT EXISTS idx_post_views_post ON post_views(post_id)`);
      await db.execute(`CREATE INDEX IF NOT EXISTS idx_post_views_user ON post_views(user_id)`);
      await db.execute(`CREATE INDEX IF NOT EXISTS idx_post_views_time ON post_views(viewed_at)`);
      console.log('post_views 表创建成功');
    }
  } catch (error) {
    console.error('确保 post_views 表存在时出错:', error);
    throw error;
  }
}

/**
 * 确保 chat_messages 表存在（聊天消息表）
 */
export async function ensureChatMessagesTable() {
  const db = await getDb();

  try {
    const checkTable = await db.execute(`
      SELECT table_name FROM information_schema.tables WHERE table_name = 'chat_messages'
    `);

    if (checkTable.rows.length === 0) {
      console.log('chat_messages 表不存在，正在创建...');
      await db.execute(`
        CREATE TABLE chat_messages (
          id SERIAL PRIMARY KEY,
          user_id INTEGER NOT NULL,
          content TEXT,
          voice_url TEXT,
          voice_duration INTEGER,
          reply_to_id INTEGER,
          reply_to_content TEXT,
          created_at TIMESTAMP DEFAULT NOW(),
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        )
      `);
      await db.execute(`CREATE INDEX IF NOT EXISTS idx_chat_messages_user ON chat_messages(user_id)`);
      await db.execute(`CREATE INDEX IF NOT EXISTS idx_chat_messages_time ON chat_messages(created_at DESC)`);
      await db.execute(`CREATE INDEX IF NOT EXISTS idx_chat_messages_reply ON chat_messages(reply_to_id)`);
      console.log('chat_messages 表创建成功');
    }
  } catch (error) {
    console.error('确保 chat_messages 表存在时出错:', error);
    throw error;
  }
}

/**
 * 确保 chat_reads 表存在（消息已读记录表）
 */
export async function ensureChatReadsTable() {
  const db = await getDb();

  try {
    const checkTable = await db.execute(`
      SELECT table_name FROM information_schema.tables WHERE table_name = 'chat_reads'
    `);

    if (checkTable.rows.length === 0) {
      console.log('chat_reads 表不存在，正在创建...');
      await db.execute(`
        CREATE TABLE chat_reads (
          id SERIAL PRIMARY KEY,
          message_id INTEGER NOT NULL,
          user_id INTEGER NOT NULL,
          read_at TIMESTAMP DEFAULT NOW(),
          FOREIGN KEY (message_id) REFERENCES chat_messages(id) ON DELETE CASCADE,
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
          UNIQUE(message_id, user_id)
        )
      `);
      await db.execute(`CREATE INDEX IF NOT EXISTS idx_chat_reads_message ON chat_reads(message_id)`);
      await db.execute(`CREATE INDEX IF NOT EXISTS idx_chat_reads_user ON chat_reads(user_id)`);
      console.log('chat_reads 表创建成功');
    }
  } catch (error) {
    console.error('确保 chat_reads 表存在时出错:', error);
    throw error;
  }
}

/**
 * 确保 post_videos 表存在（帖子视频表）
 */
export async function ensurePostVideosTable() {
  const db = await getDb();

  try {
    const checkTable = await db.execute(`
      SELECT table_name FROM information_schema.tables WHERE table_name = 'post_videos'
    `);

    if (checkTable.rows.length === 0) {
      console.log('post_videos 表不存在，正在创建...');
      await db.execute(`
        CREATE TABLE post_videos (
          id SERIAL PRIMARY KEY,
          post_id INTEGER NOT NULL,
          video_key VARCHAR(255) NOT NULL,
          video_url TEXT,
          thumbnail_key VARCHAR(255),
          thumbnail_url TEXT,
          duration INTEGER DEFAULT 0,
          width INTEGER DEFAULT 0,
          height INTEGER DEFAULT 0,
          file_size INTEGER DEFAULT 0,
          display_order INTEGER DEFAULT 0,
          created_at TIMESTAMP DEFAULT NOW(),
          FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE
        )
      `);
      await db.execute(`CREATE INDEX IF NOT EXISTS idx_post_videos_post ON post_videos(post_id)`);
      console.log('post_videos 表创建成功');
    }
  } catch (error) {
    console.error('确保 post_videos 表存在时出错:', error);
    throw error;
  }
}

/**
 * 确保 post_mentions 表存在（帖子@提及表）
 */
export async function ensurePostMentionsTable() {
  const db = await getDb();

  try {
    const checkTable = await db.execute(`
      SELECT table_name FROM information_schema.tables WHERE table_name = 'post_mentions'
    `);

    if (checkTable.rows.length === 0) {
      console.log('post_mentions 表不存在，正在创建...');
      await db.execute(`
        CREATE TABLE post_mentions (
          id SERIAL PRIMARY KEY,
          post_id INTEGER NOT NULL,
          user_id INTEGER NOT NULL,
          mentioned_by INTEGER NOT NULL,
          is_read BOOLEAN DEFAULT FALSE,
          created_at TIMESTAMP DEFAULT NOW(),
          FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE,
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
          FOREIGN KEY (mentioned_by) REFERENCES users(id) ON DELETE CASCADE,
          UNIQUE(post_id, user_id)
        )
      `);
      await db.execute(`CREATE INDEX IF NOT EXISTS idx_post_mentions_post ON post_mentions(post_id)`);
      await db.execute(`CREATE INDEX IF NOT EXISTS idx_post_mentions_user ON post_mentions(user_id)`);
      await db.execute(`CREATE INDEX IF NOT EXISTS idx_post_mentions_by ON post_mentions(mentioned_by)`);
      console.log('post_mentions 表创建成功');
    }
  } catch (error) {
    console.error('确保 post_mentions 表存在时出错:', error);
    throw error;
  }
}

/**
 * 确保 topics 表存在（话题表）
 */
export async function ensureTopicsTable() {
  const db = await getDb();

  try {
    const checkTable = await db.execute(`
      SELECT table_name FROM information_schema.tables WHERE table_name = 'topics'
    `);

    if (checkTable.rows.length === 0) {
      console.log('topics 表不存在，正在创建...');
      await db.execute(`
        CREATE TABLE topics (
          id SERIAL PRIMARY KEY,
          name VARCHAR(100) NOT NULL UNIQUE,
          description TEXT,
          cover_image_key VARCHAR(255),
          cover_image_url TEXT,
          creator_id INTEGER NOT NULL,
          post_count INTEGER DEFAULT 0,
          follow_count INTEGER DEFAULT 0,
          is_hot BOOLEAN DEFAULT FALSE,
          is_official BOOLEAN DEFAULT FALSE,
          status VARCHAR(20) DEFAULT 'active',
          created_at TIMESTAMP DEFAULT NOW(),
          updated_at TIMESTAMP DEFAULT NOW(),
          FOREIGN KEY (creator_id) REFERENCES users(id) ON DELETE SET NULL
        )
      `);
      await db.execute(`CREATE INDEX IF NOT EXISTS idx_topics_name ON topics(name)`);
      await db.execute(`CREATE INDEX IF NOT EXISTS idx_topics_creator ON topics(creator_id)`);
      await db.execute(`CREATE INDEX IF NOT EXISTS idx_topics_hot ON topics(is_hot, post_count DESC)`);
      console.log('topics 表创建成功');
    }
  } catch (error) {
    console.error('确保 topics 表存在时出错:', error);
    throw error;
  }
}

/**
 * 确保 post_topics 表存在（帖子话题关联表）
 */
export async function ensurePostTopicsTable() {
  const db = await getDb();

  try {
    const checkTable = await db.execute(`
      SELECT table_name FROM information_schema.tables WHERE table_name = 'post_topics'
    `);

    if (checkTable.rows.length === 0) {
      console.log('post_topics 表不存在，正在创建...');
      await db.execute(`
        CREATE TABLE post_topics (
          id SERIAL PRIMARY KEY,
          post_id INTEGER NOT NULL,
          topic_id INTEGER NOT NULL,
          created_at TIMESTAMP DEFAULT NOW(),
          FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE,
          FOREIGN KEY (topic_id) REFERENCES topics(id) ON DELETE CASCADE,
          UNIQUE(post_id, topic_id)
        )
      `);
      await db.execute(`CREATE INDEX IF NOT EXISTS idx_post_topics_post ON post_topics(post_id)`);
      await db.execute(`CREATE INDEX IF NOT EXISTS idx_post_topics_topic ON post_topics(topic_id)`);
      console.log('post_topics 表创建成功');
    }
  } catch (error) {
    console.error('确保 post_topics 表存在时出错:', error);
    throw error;
  }
}

/**
 * 确保 polls 表存在（投票表）
 */
export async function ensurePollsTable() {
  const db = await getDb();

  try {
    const checkTable = await db.execute(`
      SELECT table_name FROM information_schema.tables WHERE table_name = 'polls'
    `);

    if (checkTable.rows.length === 0) {
      console.log('polls 表不存在，正在创建...');
      await db.execute(`
        CREATE TABLE polls (
          id SERIAL PRIMARY KEY,
          post_id INTEGER NOT NULL,
          question VARCHAR(500) NOT NULL,
          poll_type VARCHAR(20) DEFAULT 'single',
          allow_custom_option BOOLEAN DEFAULT FALSE,
          is_anonymous BOOLEAN DEFAULT FALSE,
          show_results_before_vote BOOLEAN DEFAULT FALSE,
          max_choices INTEGER DEFAULT 1,
          total_votes INTEGER DEFAULT 0,
          ends_at TIMESTAMP,
          status VARCHAR(20) DEFAULT 'active',
          created_at TIMESTAMP DEFAULT NOW(),
          updated_at TIMESTAMP DEFAULT NOW(),
          FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE
        )
      `);
      await db.execute(`CREATE INDEX IF NOT EXISTS idx_polls_post ON polls(post_id)`);
      await db.execute(`CREATE INDEX IF NOT EXISTS idx_polls_status ON polls(status)`);
      console.log('polls 表创建成功');
    }
  } catch (error) {
    console.error('确保 polls 表存在时出错:', error);
    throw error;
  }
}

/**
 * 确保 poll_options 表存在（投票选项表）
 */
export async function ensurePollOptionsTable() {
  const db = await getDb();

  try {
    const checkTable = await db.execute(`
      SELECT table_name FROM information_schema.tables WHERE table_name = 'poll_options'
    `);

    if (checkTable.rows.length === 0) {
      console.log('poll_options 表不存在，正在创建...');
      await db.execute(`
        CREATE TABLE poll_options (
          id SERIAL PRIMARY KEY,
          poll_id INTEGER NOT NULL,
          option_text VARCHAR(200) NOT NULL,
          option_image_key VARCHAR(255),
          option_image_url TEXT,
          vote_count INTEGER DEFAULT 0,
          display_order INTEGER DEFAULT 0,
          is_custom BOOLEAN DEFAULT FALSE,
          created_by INTEGER,
          created_at TIMESTAMP DEFAULT NOW(),
          FOREIGN KEY (poll_id) REFERENCES polls(id) ON DELETE CASCADE,
          FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
        )
      `);
      await db.execute(`CREATE INDEX IF NOT EXISTS idx_poll_options_poll ON poll_options(poll_id)`);
      await db.execute(`CREATE INDEX IF NOT EXISTS idx_poll_options_order ON poll_options(poll_id, display_order)`);
      console.log('poll_options 表创建成功');
    }
  } catch (error) {
    console.error('确保 poll_options 表存在时出错:', error);
    throw error;
  }
}

/**
 * 确保 poll_votes 表存在（投票记录表）
 */
export async function ensurePollVotesTable() {
  const db = await getDb();

  try {
    const checkTable = await db.execute(`
      SELECT table_name FROM information_schema.tables WHERE table_name = 'poll_votes'
    `);

    if (checkTable.rows.length === 0) {
      console.log('poll_votes 表不存在，正在创建...');
      await db.execute(`
        CREATE TABLE poll_votes (
          id SERIAL PRIMARY KEY,
          poll_id INTEGER NOT NULL,
          option_id INTEGER NOT NULL,
          user_id INTEGER NOT NULL,
          created_at TIMESTAMP DEFAULT NOW(),
          FOREIGN KEY (poll_id) REFERENCES polls(id) ON DELETE CASCADE,
          FOREIGN KEY (option_id) REFERENCES poll_options(id) ON DELETE CASCADE,
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
          UNIQUE(poll_id, user_id, option_id)
        )
      `);
      await db.execute(`CREATE INDEX IF NOT EXISTS idx_poll_votes_poll ON poll_votes(poll_id)`);
      await db.execute(`CREATE INDEX IF NOT EXISTS idx_poll_votes_option ON poll_votes(option_id)`);
      await db.execute(`CREATE INDEX IF NOT EXISTS idx_poll_votes_user ON poll_votes(user_id)`);
      console.log('poll_votes 表创建成功');
    }
  } catch (error) {
    console.error('确保 poll_votes 表存在时出错:', error);
    throw error;
  }
}

/**
 * 确保 user_feature_restrictions 表存在（用户功能限制表）
 */
export async function ensureUserFeatureRestrictionsTable() {
  const db = await getDb();

  try {
    const checkTable = await db.execute(`
      SELECT table_name FROM information_schema.tables WHERE table_name = 'user_feature_restrictions'
    `);

    if (checkTable.rows.length === 0) {
      console.log('user_feature_restrictions 表不存在，正在创建...');
      await db.execute(`
        CREATE TABLE user_feature_restrictions (
          id SERIAL PRIMARY KEY,
          user_id INTEGER NOT NULL,
          feature_type VARCHAR(20) NOT NULL,
          reason TEXT NOT NULL,
          risk_level VARCHAR(20) NOT NULL DEFAULT 'low',
          restricted_at TIMESTAMP DEFAULT NOW(),
          expires_at TIMESTAMP,
          is_auto BOOLEAN DEFAULT TRUE,
          created_by INTEGER,
          created_at TIMESTAMP DEFAULT NOW(),
          removed_at TIMESTAMP,
          removed_by INTEGER
        )
      `);
      await db.execute(`CREATE INDEX IF NOT EXISTS idx_ufRestrictions_user_id ON user_feature_restrictions(user_id)`);
      await db.execute(`CREATE INDEX IF NOT EXISTS idx_ufRestrictions_feature_type ON user_feature_restrictions(feature_type)`);
      await db.execute(`CREATE INDEX IF NOT EXISTS idx_ufRestrictions_expires_at ON user_feature_restrictions(expires_at)`);
      console.log('user_feature_restrictions 表创建成功');
    }
  } catch (error) {
    console.error('确保 user_feature_restrictions 表存在时出错:', error);
    throw error;
  }
}

/**
 * 确保 aegis_learning_data 表存在（AEGIS学习数据表）
 */
export async function ensureAegisLearningDataTable() {
  const db = await getDb();

  try {
    const checkTable = await db.execute(`
      SELECT table_name FROM information_schema.tables WHERE table_name = 'aegis_learning_data'
    `);

    if (checkTable.rows.length === 0) {
      console.log('aegis_learning_data 表不存在，正在创建...');
      await db.execute(`
        CREATE TABLE aegis_learning_data (
          id SERIAL PRIMARY KEY,
          event_type VARCHAR(50) NOT NULL,
          user_id INTEGER,
          features JSONB NOT NULL,
          action_taken VARCHAR(30) NOT NULL,
          confidence DECIMAL(5,4),
          was_correct BOOLEAN,
          corrected_action VARCHAR(30),
          reward DECIMAL(10,4),
          created_at TIMESTAMP DEFAULT NOW(),
          feedback_at TIMESTAMP
        )
      `);
      await db.execute(`CREATE INDEX IF NOT EXISTS idx_aegis_learning_event_type ON aegis_learning_data(event_type)`);
      await db.execute(`CREATE INDEX IF NOT EXISTS idx_aegis_learning_user_id ON aegis_learning_data(user_id)`);
      await db.execute(`CREATE INDEX IF NOT EXISTS idx_aegis_learning_was_correct ON aegis_learning_data(was_correct)`);
      await db.execute(`CREATE INDEX IF NOT EXISTS idx_aegis_learning_created_at ON aegis_learning_data(created_at)`);
      console.log('aegis_learning_data 表创建成功');
    }
  } catch (error) {
    console.error('确保 aegis_learning_data 表存在时出错:', error);
    throw error;
  }
}

/**
 * 确保 aegis_behavior_patterns 表存在（AEGIS行为模式表）
 */
export async function ensureAegisBehaviorPatternsTable() {
  const db = await getDb();

  try {
    const checkTable = await db.execute(`
      SELECT table_name FROM information_schema.tables WHERE table_name = 'aegis_behavior_patterns'
    `);

    if (checkTable.rows.length === 0) {
      console.log('aegis_behavior_patterns 表不存在，正在创建...');
      await db.execute(`
        CREATE TABLE aegis_behavior_patterns (
          id SERIAL PRIMARY KEY,
          pattern_type VARCHAR(50) NOT NULL,
          pattern_data JSONB NOT NULL,
          confidence DECIMAL(5,4) DEFAULT 0.5,
          occurrence_count INTEGER DEFAULT 1,
          last_seen TIMESTAMP DEFAULT NOW(),
          is_malicious BOOLEAN DEFAULT FALSE,
          tags JSONB,
          model_version VARCHAR(20) DEFAULT '1.0',
          created_at TIMESTAMP DEFAULT NOW(),
          updated_at TIMESTAMP DEFAULT NOW()
        )
      `);
      await db.execute(`CREATE INDEX IF NOT EXISTS idx_aegis_patterns_type ON aegis_behavior_patterns(pattern_type)`);
      await db.execute(`CREATE INDEX IF NOT EXISTS idx_aegis_patterns_malicious ON aegis_behavior_patterns(is_malicious)`);
      await db.execute(`CREATE INDEX IF NOT EXISTS idx_aegis_patterns_confidence ON aegis_behavior_patterns(confidence)`);
      console.log('aegis_behavior_patterns 表创建成功');
    }
  } catch (error) {
    console.error('确保 aegis_behavior_patterns 表存在时出错:', error);
    throw error;
  }
}

/**
 * 确保 aegis_user_profiles 表存在（AEGIS用户画像表）
 */
export async function ensureAegisUserProfilesTable() {
  const db = await getDb();

  try {
    const checkTable = await db.execute(`
      SELECT table_name FROM information_schema.tables WHERE table_name = 'aegis_user_profiles'
    `);

    if (checkTable.rows.length === 0) {
      console.log('aegis_user_profiles 表不存在，正在创建...');
      await db.execute(`
        CREATE TABLE aegis_user_profiles (
          id SERIAL PRIMARY KEY,
          user_id INTEGER NOT NULL UNIQUE,
          reputation_score INTEGER DEFAULT 50,
          risk_score INTEGER DEFAULT 0,
          stats JSONB,
          matched_patterns JSONB,
          last_active_at TIMESTAMP,
          last_risk_assessment TIMESTAMP,
          created_at TIMESTAMP DEFAULT NOW(),
          updated_at TIMESTAMP DEFAULT NOW()
        )
      `);
      await db.execute(`CREATE INDEX IF NOT EXISTS idx_aegis_profiles_user_id ON aegis_user_profiles(user_id)`);
      await db.execute(`CREATE INDEX IF NOT EXISTS idx_aegis_profiles_reputation ON aegis_user_profiles(reputation_score)`);
      await db.execute(`CREATE INDEX IF NOT EXISTS idx_aegis_profiles_risk ON aegis_user_profiles(risk_score)`);
      console.log('aegis_user_profiles 表创建成功');
    }
  } catch (error) {
    console.error('确保 aegis_user_profiles 表存在时出错:', error);
    throw error;
  }
}

/**
 * 确保 aegis_model_history 表存在（AEGIS模型训练历史表）
 */
export async function ensureAegisModelHistoryTable() {
  const db = await getDb();

  try {
    const checkTable = await db.execute(`
      SELECT table_name FROM information_schema.tables WHERE table_name = 'aegis_model_history'
    `);

    if (checkTable.rows.length === 0) {
      console.log('aegis_model_history 表不存在，正在创建...');
      await db.execute(`
        CREATE TABLE aegis_model_history (
          id SERIAL PRIMARY KEY,
          version VARCHAR(20) NOT NULL,
          training_params JSONB,
          metrics JSONB,
          model_path VARCHAR(500),
          is_active BOOLEAN DEFAULT FALSE,
          training_duration INTEGER,
          created_at TIMESTAMP DEFAULT NOW()
        )
      `);
      await db.execute(`CREATE INDEX IF NOT EXISTS idx_aegis_model_version ON aegis_model_history(version)`);
      await db.execute(`CREATE INDEX IF NOT EXISTS idx_aegis_model_active ON aegis_model_history(is_active)`);
      console.log('aegis_model_history 表创建成功');
    }
  } catch (error) {
    console.error('确保 aegis_model_history 表存在时出错:', error);
    throw error;
  }
}

/**
 * 确保 plugins 表存在（插件主表）
 */
export async function ensurePluginsTable() {
  const db = await getDb();

  try {
    const checkTable = await db.execute(`
      SELECT table_name FROM information_schema.tables WHERE table_name = 'plugins'
    `);

    if (checkTable.rows.length === 0) {
      console.log('plugins 表不存在，正在创建...');
      await db.execute(`
        CREATE TABLE plugins (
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
        )
      `);
      await db.execute(`CREATE INDEX IF NOT EXISTS idx_plugins_author ON plugins(author_id)`);
      await db.execute(`CREATE INDEX IF NOT EXISTS idx_plugins_status ON plugins(status)`);
      await db.execute(`CREATE INDEX IF NOT EXISTS idx_plugins_category ON plugins(category)`);
      await db.execute(`CREATE INDEX IF NOT EXISTS idx_plugins_type ON plugins(type)`);
      await db.execute(`CREATE INDEX IF NOT EXISTS idx_plugins_slug ON plugins(slug)`);
      console.log('plugins 表创建成功');
    }
  } catch (error) {
    console.error('确保 plugins 表存在时出错:', error);
    throw error;
  }
}

/**
 * 确保 plugin_versions 表存在（插件版本表）
 */
export async function ensurePluginVersionsTable() {
  const db = await getDb();

  try {
    const checkTable = await db.execute(`
      SELECT table_name FROM information_schema.tables WHERE table_name = 'plugin_versions'
    `);

    if (checkTable.rows.length === 0) {
      console.log('plugin_versions 表不存在，正在创建...');
      await db.execute(`
        CREATE TABLE plugin_versions (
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
        )
      `);
      await db.execute(`CREATE INDEX IF NOT EXISTS idx_plugin_versions_plugin ON plugin_versions(plugin_id)`);
      await db.execute(`CREATE INDEX IF NOT EXISTS idx_plugin_versions_status ON plugin_versions(status)`);
      console.log('plugin_versions 表创建成功');
    }
  } catch (error) {
    console.error('确保 plugin_versions 表存在时出错:', error);
    throw error;
  }
}

/**
 * 确保 plugin_purchases 表存在（插件购买记录表）
 */
export async function ensurePluginPurchasesTable() {
  const db = await getDb();

  try {
    const checkTable = await db.execute(`
      SELECT table_name FROM information_schema.tables WHERE table_name = 'plugin_purchases'
    `);

    if (checkTable.rows.length === 0) {
      console.log('plugin_purchases 表不存在，正在创建...');
      await db.execute(`
        CREATE TABLE plugin_purchases (
          id SERIAL PRIMARY KEY,
          plugin_id INTEGER NOT NULL,
          user_id INTEGER NOT NULL,
          price INTEGER NOT NULL,
          author_earning INTEGER NOT NULL,
          platform_fee INTEGER NOT NULL,
          purchased_at TIMESTAMP DEFAULT NOW(),
          refunded_at TIMESTAMP,
          UNIQUE(plugin_id, user_id)
        )
      `);
      await db.execute(`CREATE INDEX IF NOT EXISTS idx_plugin_purchases_plugin ON plugin_purchases(plugin_id)`);
      await db.execute(`CREATE INDEX IF NOT EXISTS idx_plugin_purchases_user ON plugin_purchases(user_id)`);
      console.log('plugin_purchases 表创建成功');
    }
  } catch (error) {
    console.error('确保 plugin_purchases 表存在时出错:', error);
    throw error;
  }
}

/**
 * 确保 plugin_reviews 表存在（插件评价表）
 */
export async function ensurePluginReviewsTable() {
  const db = await getDb();

  try {
    const checkTable = await db.execute(`
      SELECT table_name FROM information_schema.tables WHERE table_name = 'plugin_reviews'
    `);

    if (checkTable.rows.length === 0) {
      console.log('plugin_reviews 表不存在，正在创建...');
      await db.execute(`
        CREATE TABLE plugin_reviews (
          id SERIAL PRIMARY KEY,
          plugin_id INTEGER NOT NULL,
          user_id INTEGER NOT NULL,
          rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
          content TEXT,
          created_at TIMESTAMP DEFAULT NOW(),
          updated_at TIMESTAMP DEFAULT NOW(),
          UNIQUE(plugin_id, user_id)
        )
      `);
      await db.execute(`CREATE INDEX IF NOT EXISTS idx_plugin_reviews_plugin ON plugin_reviews(plugin_id)`);
      await db.execute(`CREATE INDEX IF NOT EXISTS idx_plugin_reviews_user ON plugin_reviews(user_id)`);
      console.log('plugin_reviews 表创建成功');
    }
  } catch (error) {
    console.error('确保 plugin_reviews 表存在时出错:', error);
    throw error;
  }
}

/**
 * 确保 plugin_apis 表存在（插件API注册表）
 */
export async function ensurePluginApisTable() {
  const db = await getDb();

  try {
    const checkTable = await db.execute(`
      SELECT table_name FROM information_schema.tables WHERE table_name = 'plugin_apis'
    `);

    if (checkTable.rows.length === 0) {
      console.log('plugin_apis 表不存在，正在创建...');
      await db.execute(`
        CREATE TABLE plugin_apis (
          id SERIAL PRIMARY KEY,
          plugin_id INTEGER NOT NULL,
          api_name VARCHAR(200) NOT NULL,
          description TEXT,
          is_public BOOLEAN DEFAULT TRUE,
          call_count INTEGER DEFAULT 0,
          created_at TIMESTAMP DEFAULT NOW(),
          UNIQUE(plugin_id, api_name)
        )
      `);
      await db.execute(`CREATE INDEX IF NOT EXISTS idx_plugin_apis_plugin ON plugin_apis(plugin_id)`);
      await db.execute(`CREATE INDEX IF NOT EXISTS idx_plugin_apis_name ON plugin_apis(api_name)`);
      console.log('plugin_apis 表创建成功');
    }
  } catch (error) {
    console.error('确保 plugin_apis 表存在时出错:', error);
    throw error;
  }
}

/**
 * 确保 plugin_hooks 表存在（插件钩子注册表）
 */
export async function ensurePluginHooksTable() {
  const db = await getDb();

  try {
    const checkTable = await db.execute(`
      SELECT table_name FROM information_schema.tables WHERE table_name = 'plugin_hooks'
    `);

    if (checkTable.rows.length === 0) {
      console.log('plugin_hooks 表不存在，正在创建...');
      await db.execute(`
        CREATE TABLE plugin_hooks (
          id SERIAL PRIMARY KEY,
          plugin_id INTEGER NOT NULL,
          hook_type VARCHAR(100) NOT NULL,
          priority INTEGER DEFAULT 100,
          is_active BOOLEAN DEFAULT TRUE,
          created_at TIMESTAMP DEFAULT NOW()
        )
      `);
      await db.execute(`CREATE INDEX IF NOT EXISTS idx_plugin_hooks_plugin ON plugin_hooks(plugin_id)`);
      await db.execute(`CREATE INDEX IF NOT EXISTS idx_plugin_hooks_type ON plugin_hooks(hook_type)`);
      console.log('plugin_hooks 表创建成功');
    }
  } catch (error) {
    console.error('确保 plugin_hooks 表存在时出错:', error);
    throw error;
  }
}

/**
 * 确保 plugin_permissions 表存在（插件权限申请表）
 */
export async function ensurePluginPermissionsTable() {
  const db = await getDb();

  try {
    const checkTable = await db.execute(`
      SELECT table_name FROM information_schema.tables WHERE table_name = 'plugin_permissions'
    `);

    if (checkTable.rows.length === 0) {
      console.log('plugin_permissions 表不存在，正在创建...');
      await db.execute(`
        CREATE TABLE plugin_permissions (
          id SERIAL PRIMARY KEY,
          plugin_id INTEGER NOT NULL,
          permission VARCHAR(50) NOT NULL,
          reason TEXT NOT NULL,
          status VARCHAR(20) NOT NULL DEFAULT 'pending',
          reviewed_by INTEGER,
          reviewed_at TIMESTAMP,
          created_at TIMESTAMP DEFAULT NOW(),
          UNIQUE(plugin_id, permission)
        )
      `);
      await db.execute(`CREATE INDEX IF NOT EXISTS idx_plugin_perms_plugin ON plugin_permissions(plugin_id)`);
      await db.execute(`CREATE INDEX IF NOT EXISTS idx_plugin_perms_status ON plugin_permissions(status)`);
      console.log('plugin_permissions 表创建成功');
    }
  } catch (error) {
    console.error('确保 plugin_permissions 表存在时出错:', error);
    throw error;
  }
}

/**
 * 确保 plugin_logs 表存在（插件运行日志表）
 */
export async function ensurePluginLogsTable() {
  const db = await getDb();

  try {
    const checkTable = await db.execute(`
      SELECT table_name FROM information_schema.tables WHERE table_name = 'plugin_logs'
    `);

    if (checkTable.rows.length === 0) {
      console.log('plugin_logs 表不存在，正在创建...');
      await db.execute(`
        CREATE TABLE plugin_logs (
          id SERIAL PRIMARY KEY,
          plugin_id INTEGER NOT NULL,
          level VARCHAR(20) NOT NULL,
          message TEXT NOT NULL,
          data JSONB,
          created_at TIMESTAMP DEFAULT NOW()
        )
      `);
      await db.execute(`CREATE INDEX IF NOT EXISTS idx_plugin_logs_plugin ON plugin_logs(plugin_id)`);
      await db.execute(`CREATE INDEX IF NOT EXISTS idx_plugin_logs_level ON plugin_logs(level)`);
      await db.execute(`CREATE INDEX IF NOT EXISTS idx_plugin_logs_created ON plugin_logs(created_at)`);
      console.log('plugin_logs 表创建成功');
    }
  } catch (error) {
    console.error('确保 plugin_logs 表存在时出错:', error);
    throw error;
  }
}

/**
 * 确保 user_installed_plugins 表存在（用户已安装插件表）
 */
export async function ensureUserInstalledPluginsTable() {
  const db = await getDb();

  try {
    const checkTable = await db.execute(`
      SELECT table_name FROM information_schema.tables WHERE table_name = 'user_installed_plugins'
    `);

    if (checkTable.rows.length === 0) {
      console.log('user_installed_plugins 表不存在，正在创建...');
      await db.execute(`
        CREATE TABLE user_installed_plugins (
          id SERIAL PRIMARY KEY,
          user_id INTEGER NOT NULL,
          plugin_id INTEGER NOT NULL,
          version VARCHAR(20) NOT NULL,
          settings JSONB DEFAULT '{}',
          is_enabled BOOLEAN DEFAULT TRUE,
          installed_at TIMESTAMP DEFAULT NOW(),
          updated_at TIMESTAMP DEFAULT NOW(),
          UNIQUE(user_id, plugin_id)
        )
      `);
      await db.execute(`CREATE INDEX IF NOT EXISTS idx_user_installed_user ON user_installed_plugins(user_id)`);
      await db.execute(`CREATE INDEX IF NOT EXISTS idx_user_installed_plugin ON user_installed_plugins(plugin_id)`);
      console.log('user_installed_plugins 表创建成功');
    }
  } catch (error) {
    console.error('确保 user_installed_plugins 表存在时出错:', error);
    throw error;
  }
}

/**
 * 确保 theme_ownership 表存在（用户主题所有权表 - 替代 user_themes）
 */
export async function ensureThemeOwnershipTable() {
  const db = await getDb();

  try {
    const checkTable = await db.execute(`
      SELECT table_name FROM information_schema.tables WHERE table_name = 'theme_ownership'
    `);

    if (checkTable.rows.length === 0) {
      console.log('theme_ownership 表不存在，正在创建...');
      await db.execute(`
        CREATE TABLE theme_ownership (
          id SERIAL PRIMARY KEY,
          user_id INTEGER NOT NULL,
          theme_id INTEGER NOT NULL,
          source VARCHAR(50) NOT NULL DEFAULT 'purchase',
          acquired_at TIMESTAMP NOT NULL DEFAULT NOW(),
          expires_at TIMESTAMP,
          is_active BOOLEAN NOT NULL DEFAULT true,
          created_at TIMESTAMP NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
          UNIQUE(user_id, theme_id)
        )
      `);
      await db.execute(`CREATE INDEX idx_theme_ownership_user_id ON theme_ownership(user_id)`);
      await db.execute(`CREATE INDEX idx_theme_ownership_theme_id ON theme_ownership(theme_id)`);
      await db.execute(`CREATE INDEX idx_theme_ownership_active ON theme_ownership(user_id, is_active)`);
      console.log('theme_ownership 表创建成功');
    }
  } catch (error) {
    console.error('确保 theme_ownership 表存在时出错:', error);
    throw error;
  }
}

/**
 * 确保 theme_equipments 表存在（用户主题装备表 - 替代 user_equipped_theme）
 */
export async function ensureThemeEquipmentsTable() {
  const db = await getDb();

  try {
    const checkTable = await db.execute(`
      SELECT table_name FROM information_schema.tables WHERE table_name = 'theme_equipments'
    `);

    if (checkTable.rows.length === 0) {
      console.log('theme_equipments 表不存在，正在创建...');
      await db.execute(`
        CREATE TABLE theme_equipments (
          id SERIAL PRIMARY KEY,
          user_id INTEGER NOT NULL,
          theme_id INTEGER NOT NULL,
          ownership_id INTEGER,
          target VARCHAR(50) NOT NULL DEFAULT 'desktop',
          priority INTEGER NOT NULL DEFAULT 0,
          equipped_at TIMESTAMP NOT NULL DEFAULT NOW(),
          unequipped_at TIMESTAMP,
          created_at TIMESTAMP NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
          UNIQUE(user_id, theme_id, target)
        )
      `);
      await db.execute(`CREATE INDEX idx_theme_equipments_user_id ON theme_equipments(user_id)`);
      await db.execute(`CREATE INDEX idx_theme_equipments_theme_id ON theme_equipments(theme_id)`);
      await db.execute(`CREATE INDEX idx_theme_equipments_ownership ON theme_equipments(ownership_id)`);
      console.log('theme_equipments 表创建成功');
    }
  } catch (error) {
    console.error('确保 theme_equipments 表存在时出错:', error);
    throw error;
  }
}

export async function ensureThemesTable() {
  const db = await getDb();

  try {
    const checkTable = await db.execute(`
      SELECT table_name FROM information_schema.tables WHERE table_name = 'themes'
    `);

    if (checkTable.rows.length === 0) {
      console.log('themes 表不存在，正在创建...');
      await db.execute(`
        CREATE TABLE themes (
          id SERIAL PRIMARY KEY,
          name VARCHAR(100) NOT NULL,
          description TEXT NOT NULL,
          type VARCHAR(50) NOT NULL,
          sub_type VARCHAR(50),
          rarity VARCHAR(20) NOT NULL,
          category VARCHAR(20) NOT NULL,
          tags TEXT[],
          price DECIMAL(10, 2) NOT NULL DEFAULT 0,
          price_tier VARCHAR(20) NOT NULL,
          creator_id INTEGER NOT NULL,
          creator_name VARCHAR(100) NOT NULL,
          creator_level VARCHAR(20) NOT NULL,
          is_official BOOLEAN NOT NULL DEFAULT FALSE,
          review_status VARCHAR(20) NOT NULL DEFAULT 'pending',
          rejection_reason TEXT,
          reviewed_by INTEGER,
          reviewed_at TIMESTAMP,
          metadata JSONB NOT NULL,
          preview_urls TEXT[],
          target VARCHAR(100),
          version VARCHAR(20) NOT NULL DEFAULT '1.0.0',
          min_app_version VARCHAR(20),
          max_app_version VARCHAR(20),
          downloads INTEGER NOT NULL DEFAULT 0,
          purchases INTEGER NOT NULL DEFAULT 0,
          rating DECIMAL(3, 2) NOT NULL DEFAULT 0,
          rating_count INTEGER NOT NULL DEFAULT 0,
          created_at TIMESTAMP NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMP NOT NULL DEFAULT NOW()
        )
      `);
      await db.execute(`CREATE INDEX IF NOT EXISTS idx_themes_type ON themes(type)`);
      await db.execute(`CREATE INDEX IF NOT EXISTS idx_themes_rarity ON themes(rarity)`);
      await db.execute(`CREATE INDEX IF NOT EXISTS idx_themes_category ON themes(category)`);
      await db.execute(`CREATE INDEX IF NOT EXISTS idx_themes_creator ON themes(creator_id)`);
      await db.execute(`CREATE INDEX IF NOT EXISTS idx_themes_review_status ON themes(review_status)`);
      await db.execute(`CREATE INDEX IF NOT EXISTS idx_themes_price ON themes(price)`);
      console.log('themes 表创建成功');
    }
  } catch (error) {
    console.error('确保 themes 表存在时出错:', error);
    throw error;
  }
}

/**
 * 确保 payment_orders 表存在
 */
export async function ensurePaymentOrdersTable() {
  try {
    const db = await getDb();
    const tableCheck = await db.execute(`
      SELECT table_name FROM information_schema.tables 
      WHERE table_name = 'payment_orders'
    `);
    if (tableCheck.rows.length === 0) {
      console.log('创建 payment_orders 表...');
      await db.execute(`
        CREATE TABLE payment_orders (
          id SERIAL PRIMARY KEY,
          order_no VARCHAR(64) NOT NULL,
          platform_order_no VARCHAR(64),
          user_id INTEGER NOT NULL,
          amount NUMERIC(10,2) NOT NULL,
          fire_coins INTEGER NOT NULL,
          pay_type VARCHAR(20) NOT NULL,
          status VARCHAR(20) NOT NULL DEFAULT 'pending',
          notify_data TEXT,
          paid_at TIMESTAMP,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
      `);
      await db.execute(`CREATE UNIQUE INDEX IF NOT EXISTS idx_payment_orders_order_no ON payment_orders(order_no)`);
      await db.execute(`CREATE INDEX IF NOT EXISTS idx_payment_orders_user_id ON payment_orders(user_id)`);
      await db.execute(`CREATE INDEX IF NOT EXISTS idx_payment_orders_status ON payment_orders(status)`);
      console.log('payment_orders 表创建成功');
    }
  } catch (error) {
    console.error('确保 payment_orders 表存在时出错:', error);
    throw error;
  }
}

/**
 * 确保 site_notices 表存在（官方公告）
 */
export async function ensureSiteNoticesTable() {
  const db = await getDb();
  try {
    const checkTable = await db.execute(
      `SELECT table_name FROM information_schema.tables WHERE table_name = 'site_notices'`
    );
    if (checkTable.rows.length === 0) {
      console.log('site_notices 表不存在，正在创建...');
      await db.execute(`
        CREATE TABLE site_notices (
          id SERIAL PRIMARY KEY,
          title VARCHAR(255) NOT NULL,
          slug VARCHAR(255),
          category VARCHAR(50) NOT NULL DEFAULT 'other',
          summary TEXT,
          content TEXT NOT NULL,
          cover_image VARCHAR(500),
          attachments JSONB DEFAULT '[]',
          pinned INTEGER DEFAULT 0,
          status INTEGER DEFAULT 0,
          views INTEGER DEFAULT 0,
          author_id INTEGER NOT NULL,
          created_at TIMESTAMP DEFAULT NOW(),
          updated_at TIMESTAMP DEFAULT NOW(),
          published_at TIMESTAMP
        )
      `);
      await db.execute(`CREATE INDEX idx_site_notices_pinned ON site_notices(pinned DESC, published_at DESC)`);
      await db.execute(`CREATE INDEX idx_site_notices_status ON site_notices(status, published_at DESC)`);
      await db.execute(`CREATE INDEX idx_site_notices_category ON site_notices(category)`);
      console.log('site_notices 表创建成功');
    }
    // 确保 slug 列存在（兼容旧表）
    try {
      await db.execute(`ALTER TABLE site_notices ADD COLUMN IF NOT EXISTS slug VARCHAR(255)`);
    } catch {
      // 列已存在
    }
  } catch (error) {
    console.error('确保 site_notices 表存在时出错:', error);
    throw error;
  }
}

/**
 * 确保 site_notice_reads 表存在（公告已读记录）
 */
export async function ensureAnnouncementReadsTable() {
  const db = await getDb();
  try {
    const checkTable = await db.execute(
      `SELECT table_name FROM information_schema.tables WHERE table_name = 'site_notice_reads'`
    );
    if (checkTable.rows.length === 0) {
      console.log('site_notice_reads 表不存在，正在创建...');
      await db.execute(`
        CREATE TABLE site_notice_reads (
          id SERIAL PRIMARY KEY,
          user_id INTEGER NOT NULL,
          notice_id INTEGER NOT NULL REFERENCES site_notices(id) ON DELETE CASCADE,
          read_at TIMESTAMP DEFAULT NOW(),
          UNIQUE(user_id, notice_id)
        )
      `);
      await db.execute(`CREATE INDEX idx_site_notice_reads_user ON site_notice_reads(user_id)`);
      console.log('site_notice_reads 表创建成功');
    }
  } catch (error) {
    console.error('确保 site_notice_reads 表存在时出错:', error);
    throw error;
  }
}

/**
 * 确保 mc_bindings 表存在（Minecraft 玩家绑定）
 */
export async function ensureMcBindingsTable() {
  const db = await getDb();

  try {
    const checkTable = await db.execute(`
      SELECT table_name FROM information_schema.tables WHERE table_name = 'mc_bindings'
    `);

    if (checkTable.rows.length === 0) {
      console.log('mc_bindings 表不存在，正在创建...');
      await db.execute(`
        CREATE TABLE mc_bindings (
          id SERIAL PRIMARY KEY,
          user_id INTEGER NOT NULL,
          mc_uuid VARCHAR(36),
          mc_username VARCHAR(16),
          mc_token VARCHAR(64) NOT NULL UNIQUE,
          mod_id VARCHAR(100),
          mod_version VARCHAR(20),
          server_ip VARCHAR(50),
          is_active INTEGER DEFAULT 1,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          last_used_at TIMESTAMP,
          UNIQUE(mc_uuid)
        )
      `);
      await db.execute(`CREATE INDEX idx_mc_bindings_user_id ON mc_bindings(user_id)`);
      await db.execute(`CREATE INDEX idx_mc_bindings_mc_token ON mc_bindings(mc_token)`);
      console.log('mc_bindings 表创建成功');
    }
  } catch (error) {
    console.error('确保 mc_bindings 表存在时出错:', error);
    throw error;
  }
}

/**
 * 确保 mc_tasks 表存在（Minecraft 任务定义，支持模组自定义）
 */
export async function ensureMcTasksTable() {
  const db = await getDb();

  try {
    const checkTable = await db.execute(`
      SELECT table_name FROM information_schema.tables WHERE table_name = 'mc_tasks'
    `);

    if (checkTable.rows.length === 0) {
      console.log('mc_tasks 表不存在，正在创建...');
      await db.execute(`
        CREATE TABLE mc_tasks (
          id SERIAL PRIMARY KEY,
          mod_id VARCHAR(100) NOT NULL,
          task_key VARCHAR(100) NOT NULL,
          title VARCHAR(100) NOT NULL,
          description TEXT,
          task_type VARCHAR(20) NOT NULL DEFAULT 'custom',
          target_type VARCHAR(100),
          target_count INTEGER DEFAULT 1,
          reward_fire_coins INTEGER DEFAULT 0,
          reward_points INTEGER DEFAULT 0,
          reward_badge VARCHAR(50),
          icon VARCHAR(20) DEFAULT '🎮',
          is_active INTEGER DEFAULT 1,
          is_repeatable INTEGER DEFAULT 0,
          max_completions INTEGER DEFAULT 1,
          metadata TEXT,
          created_by INTEGER,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          UNIQUE(mod_id, task_key)
        )
      `);
      await db.execute(`CREATE INDEX idx_mc_tasks_mod_id ON mc_tasks(mod_id)`);
      await db.execute(`CREATE INDEX idx_mc_tasks_is_active ON mc_tasks(is_active)`);
      console.log('mc_tasks 表创建成功');
    }
  } catch (error) {
    console.error('确保 mc_tasks 表存在时出错:', error);
    throw error;
  }
}

/**
 * 确保 mc_player_progress 表存在（MC 玩家任务进度）
 */
export async function ensureMcPlayerProgressTable() {
  const db = await getDb();

  try {
    const checkTable = await db.execute(`
      SELECT table_name FROM information_schema.tables WHERE table_name = 'mc_player_progress'
    `);

    if (checkTable.rows.length === 0) {
      console.log('mc_player_progress 表不存在，正在创建...');
      await db.execute(`
        CREATE TABLE mc_player_progress (
          id SERIAL PRIMARY KEY,
          binding_id INTEGER NOT NULL,
          task_id INTEGER NOT NULL,
          current_count INTEGER DEFAULT 0,
          is_completed INTEGER DEFAULT 0,
          completed_at TIMESTAMP,
          is_claimed INTEGER DEFAULT 0,
          claimed_at TIMESTAMP,
          completion_data TEXT,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          UNIQUE(binding_id, task_id)
        )
      `);
      await db.execute(`CREATE INDEX idx_mc_progress_binding ON mc_player_progress(binding_id)`);
      await db.execute(`CREATE INDEX idx_mc_progress_task ON mc_player_progress(task_id)`);
      await db.execute(`CREATE INDEX idx_mc_progress_completed ON mc_player_progress(is_completed, is_claimed)`);
      console.log('mc_player_progress 表创建成功');
    }
  } catch (error) {
    console.error('确保 mc_player_progress 表存在时出错:', error);
    throw error;
  }
}

/**
 * 确保 user_video_accounts 表存在（短视频平台账号绑定表）
 */
export async function ensureVideoAccountsTable() {
  const db = await getDb();

  try {
    const checkTable = await db.execute(`
      SELECT table_name FROM information_schema.tables WHERE table_name = 'user_video_accounts'
    `);

    if (checkTable.rows.length === 0) {
      console.log('user_video_accounts 表不存在，正在创建...');
      await db.execute(`
        CREATE TABLE user_video_accounts (
          id SERIAL PRIMARY KEY,
          user_id INTEGER NOT NULL,
          platform VARCHAR(20) NOT NULL,
          platform_uid VARCHAR(100) NOT NULL,
          platform_username VARCHAR(100),
          platform_avatar TEXT,
          platform_bio TEXT,
          platform_fans_count INTEGER DEFAULT 0,
          platform_follow_count INTEGER DEFAULT 0,
          platform_like_count INTEGER DEFAULT 0,
          platform_video_count INTEGER DEFAULT 0,
          is_visible INTEGER DEFAULT 1,
          last_synced_at TIMESTAMP,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          UNIQUE(user_id, platform)
        )
      `);
      await db.execute(`CREATE INDEX idx_video_accounts_user ON user_video_accounts(user_id)`);
      await db.execute(`CREATE INDEX idx_video_accounts_platform ON user_video_accounts(platform)`);
      console.log('user_video_accounts 表创建成功');
    }
  } catch (error) {
    console.error('确保 user_video_accounts 表存在时出错:', error);
    throw error;
  }
}

/**
 * 确保赛事系统所有表存在
 */
export async function ensureTournamentTables() {
  const db = await getDb();

  try {
    // 1. 赛事游戏表
    const checkGames = await db.execute(`
      SELECT table_name FROM information_schema.tables WHERE table_name = 'tournament_games'
    `);
    if (checkGames.rows.length === 0) {
      console.log('tournament_games 表不存在，正在创建...');
      await db.execute(`
        CREATE TABLE tournament_games (
          id SERIAL PRIMARY KEY,
          name VARCHAR(50) NOT NULL UNIQUE,
          display_name VARCHAR(100) NOT NULL,
          icon VARCHAR(10) DEFAULT '',
          description TEXT,
          is_active BOOLEAN DEFAULT TRUE,
          sort_order INTEGER DEFAULT 0,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
      `);
      // 插入默认游戏
      await db.execute(`
        INSERT INTO tournament_games (name, display_name, icon, description, sort_order) VALUES
        ('honor_of_kings', '王者荣耀', '👑', '腾讯天美MOBA手游', 1),
        ('minecraft', '我的世界', '⛏️', '沙盒建造游戏', 2),
        ('call_of_duty', '使命召唤', '🎯', 'FPS射击游戏', 3),
        ('delta_force', '三角洲行动', '🔫', '战术射击游戏', 4)
        ON CONFLICT (name) DO NOTHING
      `);
      console.log('tournament_games 表创建成功');
    }

    // 确保游戏数据存在（即使表已创建但数据为空）
    const checkGamesData = await db.execute(`SELECT COUNT(*) as cnt FROM tournament_games`);
    const gameCount = Number(checkGamesData.rows[0]?.cnt || 0);
    if (gameCount === 0) {
      await db.execute(`
        INSERT INTO tournament_games (name, display_name, icon, description, sort_order) VALUES
        ('honor_of_kings', '王者荣耀', '👑', '腾讯天美MOBA手游', 1),
        ('minecraft', '我的世界', '⛏️', '沙盒建造游戏', 2),
        ('call_of_duty', '使命召唤', '🎯', 'FPS射击游戏', 3),
        ('delta_force', '三角洲行动', '🔫', '战术射击游戏', 4)
        ON CONFLICT (name) DO NOTHING
      `);
      console.log('tournament_games 默认数据已补充');
    }

    // 2. 赛事主表
    const checkTournaments = await db.execute(`
      SELECT table_name FROM information_schema.tables WHERE table_name = 'tournaments'
    `);
    if (checkTournaments.rows.length === 0) {
      console.log('tournaments 表不存在，正在创建...');
      await db.execute(`
        CREATE TABLE tournaments (
          id SERIAL PRIMARY KEY,
          title VARCHAR(200) NOT NULL,
          description TEXT,
          game_id INTEGER NOT NULL,
          format VARCHAR(30) NOT NULL DEFAULT 'single_elimination',
          status VARCHAR(20) NOT NULL DEFAULT 'draft',
          max_participants INTEGER DEFAULT 0,
          min_participants INTEGER DEFAULT 2,
          start_time TIMESTAMP,
          end_time TIMESTAMP,
          registration_deadline TIMESTAMP,
          rules TEXT,
          prize_pool VARCHAR(200),
          cover_image TEXT,
          is_featured BOOLEAN DEFAULT FALSE,
          betting_enabled BOOLEAN DEFAULT FALSE,
          auto_format BOOLEAN DEFAULT FALSE,
          group_size INTEGER DEFAULT 4,
          best_of INTEGER DEFAULT 1,
          third_place_match BOOLEAN DEFAULT TRUE,
          created_by INTEGER,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
      `);
      await db.execute(`CREATE INDEX idx_tournaments_status ON tournaments(status)`);
      await db.execute(`CREATE INDEX idx_tournaments_game ON tournaments(game_id)`);
      await db.execute(`CREATE INDEX idx_tournaments_featured ON tournaments(is_featured)`);
      console.log('tournaments 表创建成功');
    }

    // 添加 tournaments 表新字段（如果不存在）
    const tournamentColumns = await db.execute(`SELECT column_name FROM information_schema.columns WHERE table_name = 'tournaments'`);
    const colNames = tournamentColumns.rows.map((r: any) => r.column_name);
    if (!colNames.includes('tournament_type')) {
      await db.execute(`ALTER TABLE tournaments ADD COLUMN tournament_type VARCHAR(20) DEFAULT 'solo'`);
    }
    if (!colNames.includes('team_size_min')) {
      await db.execute(`ALTER TABLE tournaments ADD COLUMN team_size_min INTEGER DEFAULT 1`);
    }
    if (!colNames.includes('team_size_max')) {
      await db.execute(`ALTER TABLE tournaments ADD COLUMN team_size_max INTEGER DEFAULT 1`);
    }
    if (!colNames.includes('team_source')) {
      await db.execute(`ALTER TABLE tournaments ADD COLUMN team_source VARCHAR(20) DEFAULT 'preset'`);
    }
    if (!colNames.includes('registration_url')) {
      await db.execute(`ALTER TABLE tournaments ADD COLUMN registration_url VARCHAR(500)`);
    }
    if (!colNames.includes('roster_locked')) {
      await db.execute(`ALTER TABLE tournaments ADD COLUMN roster_locked BOOLEAN DEFAULT FALSE`);
    }
    if (!colNames.includes('roster_locked_at')) {
      await db.execute(`ALTER TABLE tournaments ADD COLUMN roster_locked_at TIMESTAMP`);
    }
    if (!colNames.includes('game_rules')) {
      await db.execute(`ALTER TABLE tournaments ADD COLUMN game_rules TEXT`);
    }
    if (!colNames.includes('bracket_mode')) {
      await db.execute(`ALTER TABLE tournaments ADD COLUMN bracket_mode VARCHAR(20) DEFAULT 'auto'`);
    }
    if (!colNames.includes('spectator_mode')) {
      await db.execute(`ALTER TABLE tournaments ADD COLUMN spectator_mode VARCHAR(20) DEFAULT 'none'`);
    }
    if (!colNames.includes('spectator_delay_seconds')) {
      await db.execute(`ALTER TABLE tournaments ADD COLUMN spectator_delay_seconds INTEGER DEFAULT 0`);
    }
    if (!colNames.includes('account_region')) {
      await db.execute(`ALTER TABLE tournaments ADD COLUMN account_region VARCHAR(100)`);
    }
    if (!colNames.includes('mvp_vote_hours')) {
      await db.execute(`ALTER TABLE tournaments ADD COLUMN mvp_vote_hours INTEGER DEFAULT 24`);
    }
    if (!colNames.includes('custom_badges')) {
      await db.execute(`ALTER TABLE tournaments ADD COLUMN custom_badges TEXT`);
    }

    // 3. 参赛选手表
    const checkParticipants = await db.execute(`
      SELECT table_name FROM information_schema.tables WHERE table_name = 'tournament_participants'
    `);
    if (checkParticipants.rows.length === 0) {
      console.log('tournament_participants 表不存在，正在创建...');
      await db.execute(`
        CREATE TABLE tournament_participants (
          id SERIAL PRIMARY KEY,
          tournament_id INTEGER NOT NULL,
          user_id INTEGER NOT NULL,
          seed INTEGER,
          group_label VARCHAR(5),
          status VARCHAR(20) DEFAULT 'registered',
          wins INTEGER DEFAULT 0,
          losses INTEGER DEFAULT 0,
          draws INTEGER DEFAULT 0,
          points INTEGER DEFAULT 0,
          score_diff INTEGER DEFAULT 0,
          registered_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          UNIQUE(tournament_id, user_id)
        )
      `);
      await db.execute(`CREATE INDEX idx_tp_tournament ON tournament_participants(tournament_id)`);
      await db.execute(`CREATE INDEX idx_tp_user ON tournament_participants(user_id)`);
      await db.execute(`CREATE INDEX idx_tp_status ON tournament_participants(status)`);
      console.log('tournament_participants 表创建成功');
    }

    // 添加 tournament_participants 新字段
    const tpColumns = await db.execute(`SELECT column_name FROM information_schema.columns WHERE table_name = 'tournament_participants'`);
    const tpColNames = tpColumns.rows.map((r: any) => r.column_name);
    if (!tpColNames.includes('team_name')) {
      await db.execute(`ALTER TABLE tournament_participants ADD COLUMN team_name VARCHAR(100)`);
    }
    if (!tpColNames.includes('team_logo')) {
      await db.execute(`ALTER TABLE tournament_participants ADD COLUMN team_logo TEXT`);
    }
    if (!tpColNames.includes('team_id')) {
      await db.execute(`ALTER TABLE tournament_participants ADD COLUMN team_id INTEGER`);
    }
    if (!tpColNames.includes('is_captain')) {
      await db.execute(`ALTER TABLE tournament_participants ADD COLUMN is_captain BOOLEAN DEFAULT FALSE`);
    }
    if (!tpColNames.includes('game_account_id')) {
      await db.execute(`ALTER TABLE tournament_participants ADD COLUMN game_account_id VARCHAR(100)`);
    }
    if (!tpColNames.includes('kda_stats')) {
      await db.execute(`ALTER TABLE tournament_participants ADD COLUMN kda_stats TEXT`);
    }

    // 4. 比赛对阵表
    const checkMatches = await db.execute(`
      SELECT table_name FROM information_schema.tables WHERE table_name = 'tournament_matches'
    `);
    if (checkMatches.rows.length === 0) {
      console.log('tournament_matches 表不存在，正在创建...');
      await db.execute(`
        CREATE TABLE tournament_matches (
          id SERIAL PRIMARY KEY,
          tournament_id INTEGER NOT NULL,
          round INTEGER NOT NULL DEFAULT 1,
          match_number INTEGER NOT NULL DEFAULT 1,
          stage VARCHAR(30) DEFAULT 'bracket',
          group_label VARCHAR(5),
          participant1_id INTEGER,
          participant2_id INTEGER,
          winner_id INTEGER,
          loser_id INTEGER,
          score1 INTEGER DEFAULT 0,
          score2 INTEGER DEFAULT 0,
          status VARCHAR(20) DEFAULT 'pending',
          scheduled_at TIMESTAMP,
          completed_at TIMESTAMP,
          best_of INTEGER DEFAULT 1,
          next_match_id INTEGER,
          next_match_slot INTEGER,
          is_third_place BOOLEAN DEFAULT FALSE,
          bracket_position INTEGER DEFAULT 0
        )
      `);
      await db.execute(`CREATE INDEX idx_tm_tournament ON tournament_matches(tournament_id)`);
      await db.execute(`CREATE INDEX idx_tm_round ON tournament_matches(tournament_id, round)`);
      await db.execute(`CREATE INDEX idx_tm_status ON tournament_matches(status)`);
      await db.execute(`CREATE INDEX idx_tm_participant1 ON tournament_matches(participant1_id)`);
      await db.execute(`CREATE INDEX idx_tm_participant2 ON tournament_matches(participant2_id)`);
      console.log('tournament_matches 表创建成功');
    }

    // 添加 tournament_matches 新字段
    const tmColumns = await db.execute(`SELECT column_name FROM information_schema.columns WHERE table_name = 'tournament_matches'`);
    const tmColNames = tmColumns.rows.map((r: any) => r.column_name);
    if (!tmColNames.includes('map_name')) {
      await db.execute(`ALTER TABLE tournament_matches ADD COLUMN map_name VARCHAR(100)`);
    }
    if (!tmColNames.includes('mvp_user_id')) {
      await db.execute(`ALTER TABLE tournament_matches ADD COLUMN mvp_user_id INTEGER`);
    }
    if (!tmColNames.includes('game_details')) {
      await db.execute(`ALTER TABLE tournament_matches ADD COLUMN game_details TEXT`);
    }

    // 5. 押注配置表
    const checkBettingConfig = await db.execute(`
      SELECT table_name FROM information_schema.tables WHERE table_name = 'tournament_betting_config'
    `);
    if (checkBettingConfig.rows.length === 0) {
      console.log('tournament_betting_config 表不存在，正在创建...');
      await db.execute(`
        CREATE TABLE tournament_betting_config (
          id SERIAL PRIMARY KEY,
          tournament_id INTEGER NOT NULL UNIQUE,
          enabled BOOLEAN DEFAULT FALSE,
          min_bet INTEGER DEFAULT 10,
          max_bet INTEGER DEFAULT 10000,
          lock_minutes_before INTEGER DEFAULT 5,
          odds_mode VARCHAR(20) DEFAULT 'auto',
          commission_rate INTEGER DEFAULT 5,
          currency_name VARCHAR(50) DEFAULT '积分',
          allow_live_betting BOOLEAN DEFAULT FALSE,
          max_betters_per_match INTEGER DEFAULT 0,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
      `);
      console.log('tournament_betting_config 表创建成功');
    }

    // 6. 押注记录表
    const checkBets = await db.execute(`
      SELECT table_name FROM information_schema.tables WHERE table_name = 'tournament_bets'
    `);
    if (checkBets.rows.length === 0) {
      console.log('tournament_bets 表不存在，正在创建...');
      await db.execute(`
        CREATE TABLE tournament_bets (
          id SERIAL PRIMARY KEY,
          match_id INTEGER NOT NULL,
          user_id INTEGER NOT NULL,
          participant_id INTEGER NOT NULL,
          amount INTEGER NOT NULL,
          odds DECIMAL(10,2) NOT NULL DEFAULT 1.50,
          status VARCHAR(20) DEFAULT 'pending',
          potential_win INTEGER DEFAULT 0,
          actual_win INTEGER DEFAULT 0,
          settled_at TIMESTAMP,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
      `);
      await db.execute(`CREATE INDEX idx_tb_match ON tournament_bets(match_id)`);
      await db.execute(`CREATE INDEX idx_tb_user ON tournament_bets(user_id)`);
      await db.execute(`CREATE INDEX idx_tb_status ON tournament_bets(status)`);
      console.log('tournament_bets 表创建成功');
    }

    // 7. 赛事新闻/预告表
    const checkNews = await db.execute(`
      SELECT table_name FROM information_schema.tables WHERE table_name = 'tournament_news'
    `);
    if (checkNews.rows.length === 0) {
      console.log('tournament_news 表不存在，正在创建...');
      await db.execute(`
        CREATE TABLE tournament_news (
          id SERIAL PRIMARY KEY,
          tournament_id INTEGER NOT NULL,
          title VARCHAR(200) NOT NULL,
          content TEXT,
          type VARCHAR(20) DEFAULT 'announcement',
          is_pinned BOOLEAN DEFAULT FALSE,
          created_by INTEGER,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
      `);
      await db.execute(`CREATE INDEX idx_tn_tournament ON tournament_news(tournament_id)`);
      console.log('tournament_news 表创建成功');
    }

  } catch (error) {
    console.error('确保赛事系统表存在时出错:', error);
    throw error;
  }
}


/**
 * 确保分享口令系统表存在
 */
export async function ensureShareCodesTable() {
  const db = await getDb();
  try {
    const checkTable = await db.execute(`
      SELECT table_name FROM information_schema.tables WHERE table_name = 'share_codes'
    `);
    if (checkTable.rows.length === 0) {
      console.log('share_codes 表不存在，正在创建...');
      await db.execute(`
        CREATE TABLE share_codes (
          id SERIAL PRIMARY KEY,
          code VARCHAR(7) NOT NULL UNIQUE,
          creator_id INTEGER NOT NULL,
          type VARCHAR(20) NOT NULL DEFAULT 'payment',
          target_type VARCHAR(20),
          target_id INTEGER,
          fire_coins_amount INTEGER DEFAULT 0,
          contribution_points_amount INTEGER DEFAULT 0,
          max_uses INTEGER DEFAULT 1,
          current_uses INTEGER DEFAULT 0,
          status VARCHAR(20) DEFAULT 'active',
          description TEXT,
          expires_at TIMESTAMP,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
      `);
      await db.execute(`CREATE INDEX idx_share_codes_code ON share_codes(code)`);
      await db.execute(`CREATE INDEX idx_share_codes_creator ON share_codes(creator_id)`);
      await db.execute(`CREATE INDEX idx_share_codes_status ON share_codes(status)`);
      await db.execute(`CREATE INDEX idx_share_codes_type ON share_codes(type)`);
      console.log('share_codes 表创建成功');
    }

    // 迁移：添加新列（如果不存在）
    const columnsCheck = await db.execute(`
      SELECT column_name FROM information_schema.columns WHERE table_name = 'share_codes'
    `);
    const existingColumns = columnsCheck.rows.map((r: any) => r.column_name);
    
    if (!existingColumns.includes('content_html')) {
      await db.execute(`ALTER TABLE share_codes ADD COLUMN content_html TEXT`);
    }
    if (!existingColumns.includes('content_markdown')) {
      await db.execute(`ALTER TABLE share_codes ADD COLUMN content_markdown TEXT`);
    }
    if (!existingColumns.includes('content_text')) {
      await db.execute(`ALTER TABLE share_codes ADD COLUMN content_text TEXT`);
    }
    if (!existingColumns.includes('red_packet_total')) {
      await db.execute(`ALTER TABLE share_codes ADD COLUMN red_packet_total INTEGER DEFAULT 0`);
    }
    if (!existingColumns.includes('red_packet_count')) {
      await db.execute(`ALTER TABLE share_codes ADD COLUMN red_packet_count INTEGER DEFAULT 0`);
    }
    if (!existingColumns.includes('red_packet_remaining')) {
      await db.execute(`ALTER TABLE share_codes ADD COLUMN red_packet_remaining INTEGER DEFAULT 0`);
    }

    const checkRedemptions = await db.execute(`
      SELECT table_name FROM information_schema.tables WHERE table_name = 'share_code_redemptions'
    `);
    if (checkRedemptions.rows.length === 0) {
      console.log('share_code_redemptions 表不存在，正在创建...');
      await db.execute(`
        CREATE TABLE share_code_redemptions (
          id SERIAL PRIMARY KEY,
          share_code_id INTEGER NOT NULL,
          redeemer_id INTEGER NOT NULL,
          fire_coins_transferred INTEGER DEFAULT 0,
          contribution_points_transferred INTEGER DEFAULT 0,
          status VARCHAR(20) DEFAULT 'completed',
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
      `);
      await db.execute(`CREATE INDEX idx_scr_share_code ON share_code_redemptions(share_code_id)`);
      await db.execute(`CREATE INDEX idx_scr_redeemer ON share_code_redemptions(redeemer_id)`);
      await db.execute(`CREATE UNIQUE INDEX idx_scr_unique ON share_code_redemptions(share_code_id, redeemer_id)`);
      console.log('share_code_redemptions 表创建成功');
    }
  } catch (error) {
    console.error('确保分享口令表存在时出错:', error);
    throw error;
  }
}

/**
 * 确保邮件系统表存在
 */
export async function ensureMailSystemTables() {
  const db = await getDb();
  try {
    const checkMails = await db.execute(`
      SELECT table_name FROM information_schema.tables WHERE table_name = 'system_mails'
    `);
    if (checkMails.rows.length === 0) {
      console.log('system_mails 表不存在，正在创建...');
      await db.execute(`
        CREATE TABLE system_mails (
          id SERIAL PRIMARY KEY,
          sender_id INTEGER NOT NULL,
          title VARCHAR(200) NOT NULL,
          content TEXT NOT NULL,
          mail_type VARCHAR(20) DEFAULT 'normal',
          fire_coins_reward INTEGER DEFAULT 0,
          contribution_points_reward INTEGER DEFAULT 0,
          claim_condition VARCHAR(30) DEFAULT 'none',
          condition_target_type VARCHAR(20),
          condition_target_id INTEGER,
          referenced_post_ids TEXT,
          referenced_announcement_ids TEXT,
          referenced_user_ids TEXT,
          target_type VARCHAR(20) DEFAULT 'all',
          target_user_ids TEXT,
          status VARCHAR(20) DEFAULT 'sent',
          sent_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
      `);
      await db.execute(`CREATE INDEX idx_mails_sender ON system_mails(sender_id)`);
      await db.execute(`CREATE INDEX idx_mails_status ON system_mails(status)`);
      await db.execute(`CREATE INDEX idx_mails_type ON system_mails(mail_type)`);
      console.log('system_mails 表创建成功');
    }

    const checkUserMails = await db.execute(`
      SELECT table_name FROM information_schema.tables WHERE table_name = 'user_mails'
    `);
    if (checkUserMails.rows.length === 0) {
      console.log('user_mails 表不存在，正在创建...');
      await db.execute(`
        CREATE TABLE user_mails (
          id SERIAL PRIMARY KEY,
          mail_id INTEGER NOT NULL,
          user_id INTEGER NOT NULL,
          is_read BOOLEAN DEFAULT FALSE,
          is_claimed BOOLEAN DEFAULT FALSE,
          claimed_at TIMESTAMP,
          read_at TIMESTAMP,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
      `);
      await db.execute(`CREATE INDEX idx_um_mail ON user_mails(mail_id)`);
      await db.execute(`CREATE INDEX idx_um_user ON user_mails(user_id)`);
      await db.execute(`CREATE INDEX idx_um_read ON user_mails(is_read)`);
      await db.execute(`CREATE UNIQUE INDEX idx_um_unique ON user_mails(mail_id, user_id)`);
      console.log('user_mails 表创建成功');
    }
  } catch (error) {
    console.error('确保邮件系统表存在时出错:', error);
    throw error;
  }
}

/**
 * 确保 guide_pages 表存在（引导页表）
 */
export async function ensureGuidePagesTable() {
  const db = await getDb();

  try {
    const checkTable = await db.execute(`
      SELECT table_name FROM information_schema.tables WHERE table_name = 'guide_pages'
    `);

    if (checkTable.rows.length === 0) {
      console.log('guide_pages 表不存在，正在创建...');
      await db.execute(`
        CREATE TABLE guide_pages (
          id SERIAL PRIMARY KEY,
          title VARCHAR(200) NOT NULL,
          slug VARCHAR(100) NOT NULL UNIQUE,
          content TEXT NOT NULL,
          summary VARCHAR(500),
          cover_image VARCHAR(500),
          category VARCHAR(50) DEFAULT 'guide',
          tags VARCHAR(500),
          author_id INTEGER NOT NULL,
          status INTEGER DEFAULT 0,
          views INTEGER DEFAULT 0,
          allow_forum_refs BOOLEAN DEFAULT TRUE,
          created_at TIMESTAMP DEFAULT NOW(),
          updated_at TIMESTAMP DEFAULT NOW(),
          published_at TIMESTAMP
        )
      `);
      await db.execute(`CREATE INDEX idx_gp_slug ON guide_pages(slug)`);
      await db.execute(`CREATE INDEX idx_gp_status ON guide_pages(status)`);
      await db.execute(`CREATE INDEX idx_gp_category ON guide_pages(category)`);
      await db.execute(`CREATE INDEX idx_gp_author ON guide_pages(author_id)`);
      console.log('guide_pages 表创建成功');
    }
  } catch (error) {
    console.error('确保引导页表存在时出错:', error);
    throw error;
  }
}

/**
 * 确保收录资源系统相关表存在
 */
async function ensureResourceTables() {
  const db = await getDb();

  // 资源文件夹表
  try {
    await db.execute(`
      CREATE TABLE IF NOT EXISTS resource_folders (
        id SERIAL PRIMARY KEY,
        name VARCHAR(200) NOT NULL,
        description TEXT DEFAULT '',
        icon VARCHAR(50) DEFAULT 'folder',
        parent_id INTEGER DEFAULT NULL,
        sort_order INTEGER DEFAULT 0,
        is_public BOOLEAN DEFAULT true,
        created_by INTEGER NOT NULL,
        created_at TIMESTAMP DEFAULT NOW(),
        updated_at TIMESTAMP DEFAULT NOW()
      )
    `);
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_rf_parent ON resource_folders(parent_id)`);
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_rf_public ON resource_folders(is_public)`);
  } catch (error) {
    console.error('确保资源文件夹表存在时出错:', error);
    throw error;
  }

  // 资源文件表
  try {
    await db.execute(`
      CREATE TABLE IF NOT EXISTS resources (
        id SERIAL PRIMARY KEY,
        folder_id INTEGER DEFAULT NULL,
        name VARCHAR(500) NOT NULL,
        description TEXT DEFAULT '',
        file_key VARCHAR(1000) NOT NULL,
        file_size BIGINT DEFAULT 0,
        file_type VARCHAR(100) DEFAULT '',
        content_type VARCHAR(200) DEFAULT '',
        download_count INTEGER DEFAULT 0,
        is_public BOOLEAN DEFAULT true,
        created_by INTEGER NOT NULL,
        created_at TIMESTAMP DEFAULT NOW(),
        updated_at TIMESTAMP DEFAULT NOW()
      )
    `);
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_res_folder ON resources(folder_id)`);
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_res_public ON resources(is_public)`);
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_res_created ON resources(created_at DESC)`);
  } catch (error) {
    console.error('确保资源文件表存在时出错:', error);
    throw error;
  }
}

// 聊天已精简为公共聊天室（chat_messages），v2 私信/群聊相关表已弃用，统一清理
async function dropLegacyChatTables() {
  const db = await getDb();
  try {
    await db.execute(`DROP TABLE IF EXISTS chat_requests`);
    await db.execute(`DROP TABLE IF EXISTS chat_blocks`);
    await db.execute(`DROP TABLE IF EXISTS chat_conversation_members`);
    await db.execute(`DROP TABLE IF EXISTS chat_messages_v2`);
    await db.execute(`DROP TABLE IF EXISTS chat_conversations`);
  } catch { /* 忽略清理失败 */ }
}

// 登录密钥表：用户自定义5位登录密钥 + 系统随机生成的4位密钥，成对用于登录
async function ensureLoginKeysTable() {
  const db = await getDb();
  try {
    await db.execute(`
      CREATE TABLE IF NOT EXISTS login_keys (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL,
        user_key VARCHAR(5) NOT NULL,
        system_key VARCHAR(4) NOT NULL,
        label VARCHAR(100) DEFAULT '登录密钥',
        is_active BOOLEAN DEFAULT true,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        last_used_at TIMESTAMP DEFAULT NULL,
        UNIQUE(user_id, user_key)
      )
    `);
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_login_keys_user ON login_keys(user_id)`);
  } catch (error) {
    console.error('确保登录密钥表存在时出错:', error);
  }
}

/**
 * 确保游戏平台表存在（games / game_reviews）
 */
/** 游戏平台建表并发竞态错误（表/索引已存在、系统目录唯一冲突） */
function isGamesConcurrencyError(error: unknown): boolean {
  const code = (error as { code?: string })?.code || '';
  const msg = String((error as { message?: string })?.message || '');
  return (
    code === '42P07' ||
    code === '23505' ||
    msg.includes('already exists') ||
    msg.includes('duplicate key')
  );
}

export async function ensureGamesTables() {
  const db = await getDb();

  try {
    const checkTable = await db.execute(`
      SELECT table_name FROM information_schema.tables WHERE table_name = 'games'
    `);

    if (checkTable.rows.length === 0) {
      console.log('games 表不存在，正在创建...');
      try {
        await db.execute(`
          CREATE TABLE games (
            id SERIAL PRIMARY KEY,
            slug VARCHAR(80) UNIQUE NOT NULL,
            name VARCHAR(60) NOT NULL,
            description TEXT DEFAULT '',
            category VARCHAR(20) DEFAULT 'casual',
            cover_url TEXT DEFAULT '',
            game_type VARCHAR(20) DEFAULT 'html5',
            file_key TEXT DEFAULT '',
            file_size INTEGER DEFAULT 0,
            scan_report JSONB,
            version VARCHAR(20) DEFAULT '1.0.0',
            status VARCHAR(20) DEFAULT 'pending',
            review_note TEXT DEFAULT '',
            reviewed_by INTEGER,
            reviewed_at TIMESTAMP,
            developer_id INTEGER NOT NULL,
            developer_name VARCHAR(100) DEFAULT '',
            price_coins INTEGER DEFAULT 0,
            play_count INTEGER DEFAULT 0,
            like_count INTEGER DEFAULT 0,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            published_at TIMESTAMP
          )
        `);
        await db.execute(`CREATE INDEX idx_games_developer ON games(developer_id)`);
        await db.execute(`CREATE INDEX idx_games_status ON games(status)`);
        await db.execute(`CREATE INDEX idx_games_category ON games(category)`);
      } catch (createErr) {
        // 并发建表竞态：表/索引可能已被其他 worker 创建（42P07 already exists / 23505 dup key），静默跳过
        if (!isGamesConcurrencyError(createErr)) throw createErr;
        console.log('games 表已由并发请求创建，跳过');
      }
      console.log('games 表创建成功');
    }

    const checkReviews = await db.execute(`
      SELECT table_name FROM information_schema.tables WHERE table_name = 'game_reviews'
    `);

    if (checkReviews.rows.length === 0) {
      console.log('game_reviews 表不存在，正在创建...');
      try {
        await db.execute(`
          CREATE TABLE game_reviews (
            id SERIAL PRIMARY KEY,
            game_id INTEGER NOT NULL,
            user_id INTEGER NOT NULL,
            content TEXT NOT NULL,
            rating INTEGER DEFAULT 5,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            UNIQUE(game_id, user_id)
          )
        `);
        await db.execute(`CREATE INDEX idx_game_reviews_game ON game_reviews(game_id)`);
      } catch (createErr) {
        // 并发建表竞态：同上，忽略已存在错误
        if (!isGamesConcurrencyError(createErr)) throw createErr;
        console.log('game_reviews 表已由并发请求创建，跳过');
      }
      console.log('game_reviews 表创建成功');
    }

    // 游玩门票表（第 2 期：play_token 一次性/短时效门票）
    const checkPlayTokens = await db.execute(`
      SELECT table_name FROM information_schema.tables WHERE table_name = 'game_play_tokens'
    `);

    if (checkPlayTokens.rows.length === 0) {
      console.log('game_play_tokens 表不存在，正在创建...');
      try {
        await db.execute(`
          CREATE TABLE game_play_tokens (
            id SERIAL PRIMARY KEY,
            token VARCHAR(64) UNIQUE NOT NULL,
            game_id INTEGER NOT NULL,
            user_id INTEGER NOT NULL,
            expires_at TIMESTAMP NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
          )
        `);
        await db.execute(`CREATE INDEX idx_game_play_tokens_user ON game_play_tokens(user_id)`);
        await db.execute(`CREATE INDEX idx_game_play_tokens_game ON game_play_tokens(game_id)`);
      } catch (createErr) {
        if (!isGamesConcurrencyError(createErr)) throw createErr;
        console.log('game_play_tokens 表已由并发请求创建，跳过');
      }
      console.log('game_play_tokens 表创建成功');
    }

    // 游戏成绩表（成绩上报 + 榜单）
    const checkScores = await db.execute(`
      SELECT table_name FROM information_schema.tables WHERE table_name = 'game_scores'
    `);

    if (checkScores.rows.length === 0) {
      console.log('game_scores 表不存在，正在创建...');
      try {
        await db.execute(`
          CREATE TABLE game_scores (
            id SERIAL PRIMARY KEY,
            game_id INTEGER NOT NULL,
            user_id INTEGER NOT NULL,
            username VARCHAR(100) DEFAULT '',
            score INTEGER NOT NULL DEFAULT 0,
            duration_sec INTEGER DEFAULT 0,
            play_token VARCHAR(64) DEFAULT '',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
          )
        `);
        await db.execute(`CREATE INDEX idx_game_scores_game ON game_scores(game_id)`);
        await db.execute(`CREATE INDEX idx_game_scores_user ON game_scores(user_id)`);
      } catch (createErr) {
        if (!isGamesConcurrencyError(createErr)) throw createErr;
        console.log('game_scores 表已由并发请求创建，跳过');
      }
      console.log('game_scores 表创建成功');
    }

    // game_scores 补列（第 5 期：服务端唯一裁判——会话凭证/认证档预留/调试标记）
    const scoreCols = await db.execute(`
      SELECT column_name FROM information_schema.columns WHERE table_name = 'game_scores'
    `);
    const scoreColNames = new Set(scoreCols.rows.map((r) => String(r.column_name)));
    if (!scoreColNames.has('session_token')) {
      await db.execute(`ALTER TABLE game_scores ADD COLUMN session_token VARCHAR(64) DEFAULT ''`);
      console.log('game_scores.session_token 列已添加');
    }
    if (!scoreColNames.has('certified')) {
      await db.execute(`ALTER TABLE game_scores ADD COLUMN certified BOOLEAN DEFAULT false`);
      console.log('game_scores.certified 列已添加（认证档预留位，本期恒 false）');
    }
    if (!scoreColNames.has('is_debug')) {
      await db.execute(`ALTER TABLE game_scores ADD COLUMN is_debug BOOLEAN DEFAULT false`);
      console.log('game_scores.is_debug 列已添加');
    }

    // 每局会话表（第 5 期：一次性结算凭证 + 服务端种子/参数下发 + 调试逃生）
    const checkSessions = await db.execute(`
      SELECT table_name FROM information_schema.tables WHERE table_name = 'game_sessions'
    `);
    if (checkSessions.rows.length === 0) {
      try {
        await db.execute(`
          CREATE TABLE game_sessions (
            id SERIAL PRIMARY KEY,
            session_token VARCHAR(64) UNIQUE NOT NULL,
            game_id INTEGER NOT NULL,
            user_id INTEGER NOT NULL,
            seed VARCHAR(32) NOT NULL,
            config JSONB,
            is_debug BOOLEAN DEFAULT false,
            status VARCHAR(12) DEFAULT 'open',
            report_count INTEGER DEFAULT 0,
            last_report_score INTEGER DEFAULT 0,
            started_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            expires_at TIMESTAMP NOT NULL,
            consumed_at TIMESTAMP
          )
        `);
        await db.execute(`CREATE INDEX idx_game_sessions_user ON game_sessions(user_id)`);
        await db.execute(`CREATE INDEX idx_game_sessions_game ON game_sessions(game_id)`);
        await db.execute(`CREATE INDEX idx_game_sessions_status ON game_sessions(status, expires_at)`);
      } catch (createErr) {
        if (!isGamesConcurrencyError(createErr)) throw createErr;
        console.log('game_sessions 表已由并发请求创建，跳过');
      }
      console.log('game_sessions 表创建成功');
    }

    // 反作弊违规标记表（第 5 期：先标记后惩罚——影子模式落点）
    const checkFlags = await db.execute(`
      SELECT table_name FROM information_schema.tables WHERE table_name = 'game_anticheat_flags'
    `);
    if (checkFlags.rows.length === 0) {
      try {
        await db.execute(`
          CREATE TABLE game_anticheat_flags (
            id SERIAL PRIMARY KEY,
            user_id INTEGER NOT NULL,
            game_id INTEGER NOT NULL,
            session_id INTEGER,
            rule_code VARCHAR(40) NOT NULL,
            severity VARCHAR(10) NOT NULL DEFAULT 'medium',
            action VARCHAR(12) NOT NULL DEFAULT 'mark',
            detail JSONB,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
          )
        `);
        await db.execute(`CREATE INDEX idx_ac_flags_user ON game_anticheat_flags(user_id, rule_code)`);
        await db.execute(`CREATE INDEX idx_ac_flags_game ON game_anticheat_flags(game_id)`);
      } catch (createErr) {
        if (!isGamesConcurrencyError(createErr)) throw createErr;
        console.log('game_anticheat_flags 表已由并发请求创建，跳过');
      }
      console.log('game_anticheat_flags 表创建成功');
    }

    // 游戏平台全局配置 KV（shadow_mode 等）
    const checkConfig = await db.execute(`
      SELECT table_name FROM information_schema.tables WHERE table_name = 'game_config'
    `);
    if (checkConfig.rows.length === 0) {
      try {
        await db.execute(`
          CREATE TABLE game_config (
            key VARCHAR(60) PRIMARY KEY,
            value JSONB NOT NULL,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
          )
        `);
        await db.execute(`
          INSERT INTO game_config (key, value) VALUES ('shadow_mode', 'true'::jsonb)
        `);
      } catch (createErr) {
        if (!isGamesConcurrencyError(createErr)) throw createErr;
        console.log('game_config 表已由并发请求创建，跳过');
      }
      console.log('game_config 表创建成功（shadow_mode 默认 true）');
    }

    // 第 5 期·部分二：游戏版本表（作者上传安检流水线 / 版本管理 / 原子替换 / 回滚）
    const checkVersions = await db.execute(`
      SELECT table_name FROM information_schema.tables WHERE table_name = 'game_versions'
    `);
    if (checkVersions.rows.length === 0) {
      try {
        await db.execute(`
          CREATE TABLE game_versions (
            id SERIAL PRIMARY KEY,
            game_id INTEGER NOT NULL,
            version VARCHAR(20) NOT NULL,
            file_key TEXT NOT NULL,
            file_size BIGINT DEFAULT 0,
            scan_verdict VARCHAR(12) NOT NULL DEFAULT 'rejected',
            scan_report JSONB,
            status VARCHAR(20) NOT NULL DEFAULT 'rejected',
            review_note TEXT,
            reviewed_by TEXT,
            reviewed_at TIMESTAMP,
            uploaded_by INTEGER NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            CONSTRAINT uq_game_version UNIQUE (game_id, version)
          )
        `);
        await db.execute(`CREATE INDEX idx_game_versions_game ON game_versions(game_id)`);
        await db.execute(`CREATE INDEX idx_game_versions_status ON game_versions(game_id, status)`);
        console.log('game_versions 表创建成功');
      } catch (createErr) {
        if (!isGamesConcurrencyError(createErr)) throw createErr;
        console.log('game_versions 表已由并发请求创建，跳过');
      }
    }

    // 寂零快跑·多人竞速房间表（房间 + 成员实时进度）
    const checkRaceRooms = await db.execute(`
      SELECT table_name FROM information_schema.tables WHERE table_name = 'game_race_rooms'
    `);
    if (checkRaceRooms.rows.length === 0) {
      try {
        await db.execute(`
          CREATE TABLE game_race_rooms (
            id SERIAL PRIMARY KEY,
            game_id INTEGER NOT NULL,
            room_code VARCHAR(8) NOT NULL UNIQUE,
            status VARCHAR(16) NOT NULL DEFAULT 'open',
            host_user_id INTEGER NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
          )
        `);
        await db.execute(`CREATE INDEX idx_race_rooms_game ON game_race_rooms(game_id)`);
        console.log('game_race_rooms 表创建成功');
      } catch (createErr) {
        if (!isGamesConcurrencyError(createErr)) throw createErr;
        console.log('game_race_rooms 表已由并发请求创建，跳过');
      }
    }
    const checkRaceMembers = await db.execute(`
      SELECT table_name FROM information_schema.tables WHERE table_name = 'game_race_members'
    `);
    if (checkRaceMembers.rows.length === 0) {
      try {
        await db.execute(`
          CREATE TABLE game_race_members (
            id SERIAL PRIMARY KEY,
            room_id INTEGER NOT NULL,
            user_id INTEGER NOT NULL,
            username VARCHAR(64) NOT NULL DEFAULT '',
            meters INTEGER NOT NULL DEFAULT 0,
            max_meters INTEGER NOT NULL DEFAULT 0,
            finished BOOLEAN NOT NULL DEFAULT FALSE,
            last_seen TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            CONSTRAINT uq_race_member UNIQUE (room_id, user_id)
          )
        `);
        await db.execute(`CREATE INDEX idx_race_members_room ON game_race_members(room_id)`);
        console.log('game_race_members 表创建成功');
      } catch (createErr) {
        if (!isGamesConcurrencyError(createErr)) throw createErr;
        console.log('game_race_members 表已由并发请求创建，跳过');
      }
    }

    // 寂零快跑·UGC 模组分享码表（玩家上传关卡/模组分享码到社区）
    const checkUgcCodes = await db.execute(`
      SELECT table_name FROM information_schema.tables WHERE table_name = 'game_ugc_codes'
    `);
    if (checkUgcCodes.rows.length === 0) {
      try {
        await db.execute(`
          CREATE TABLE game_ugc_codes (
            id SERIAL PRIMARY KEY,
            game_id INTEGER NOT NULL,
            user_id INTEGER NOT NULL,
            username VARCHAR(64) NOT NULL DEFAULT '',
            kind VARCHAR(8) NOT NULL DEFAULT 'level',
            name VARCHAR(64) NOT NULL DEFAULT '',
            code TEXT NOT NULL,
            downloads INTEGER NOT NULL DEFAULT 0,
            likes INTEGER NOT NULL DEFAULT 0,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
          )
        `);
        await db.execute(`CREATE INDEX idx_ugc_codes_game ON game_ugc_codes(game_id)`);
        console.log('game_ugc_codes 表创建成功');
      } catch (createErr) {
        if (!isGamesConcurrencyError(createErr)) throw createErr;
        console.log('game_ugc_codes 表已由并发请求创建，跳过');
      }
    }

    // 第 3 期：内置游戏标记列（game_type='builtin' 的官方组件类游戏，如五子棋）
    const checkBuiltinCol = await db.execute(`
      SELECT column_name FROM information_schema.columns
      WHERE table_name = 'games' AND column_name = 'builtin_key'
    `);
    if (checkBuiltinCol.rows.length === 0) {
      try {
        await db.execute(`ALTER TABLE games ADD COLUMN builtin_key VARCHAR(40) DEFAULT ''`);
        console.log('games.builtin_key 列已添加');
      } catch (colErr) {
        if (!isGamesConcurrencyError(colErr)) throw colErr;
        console.log('games.builtin_key 已由并发请求添加，跳过');
      }
    }

    // 第 3 期：联机对战三表（五子棋天梯）
    const checkRooms = await db.execute(`
      SELECT table_name FROM information_schema.tables WHERE table_name = 'game_rooms'
    `);
    if (checkRooms.rows.length === 0) {
      try {
        await db.execute(`
          CREATE TABLE game_rooms (
            id SERIAL PRIMARY KEY,
            room_code VARCHAR(8) UNIQUE NOT NULL,
            game_slug VARCHAR(80) NOT NULL DEFAULT 'gomoku-official',
            host_user_id INTEGER NOT NULL,
            status VARCHAR(20) NOT NULL DEFAULT 'waiting',
            board TEXT NOT NULL DEFAULT '',
            current_turn INTEGER,
            turn_started_at TIMESTAMP,
            winner_id INTEGER,
            win_reason VARCHAR(30) DEFAULT '',
            round_no INTEGER NOT NULL DEFAULT 1,
            rematch_host BOOLEAN NOT NULL DEFAULT FALSE,
            rematch_guest BOOLEAN NOT NULL DEFAULT FALSE,
            last_move_at TIMESTAMP,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
          )
        `);
        await db.execute(`CREATE INDEX idx_game_rooms_code ON game_rooms(room_code)`);
        await db.execute(`CREATE INDEX idx_game_rooms_status ON game_rooms(status)`);
      } catch (createErr) {
        if (!isGamesConcurrencyError(createErr)) throw createErr;
        console.log('game_rooms 表已由并发请求创建，跳过');
      }
      console.log('game_rooms 表创建成功');
    }

    const checkRoomPlayers = await db.execute(`
      SELECT table_name FROM information_schema.tables WHERE table_name = 'game_room_players'
    `);
    if (checkRoomPlayers.rows.length === 0) {
      try {
        await db.execute(`
          CREATE TABLE game_room_players (
            id SERIAL PRIMARY KEY,
            room_id INTEGER NOT NULL,
            user_id INTEGER NOT NULL,
            username VARCHAR(100) DEFAULT '',
            color VARCHAR(10) DEFAULT '',
            last_seen TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            joined_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            UNIQUE(room_id, user_id)
          )
        `);
        await db.execute(`CREATE INDEX idx_game_room_players_room ON game_room_players(room_id)`);
        await db.execute(`CREATE INDEX idx_game_room_players_user ON game_room_players(user_id)`);
      } catch (createErr) {
        if (!isGamesConcurrencyError(createErr)) throw createErr;
        console.log('game_room_players 表已由并发请求创建，跳过');
      }
      console.log('game_room_players 表创建成功');
    }

    const checkRoomEvents = await db.execute(`
      SELECT table_name FROM information_schema.tables WHERE table_name = 'game_events'
    `);
    if (checkRoomEvents.rows.length === 0) {
      try {
        await db.execute(`
          CREATE TABLE game_events (
            id SERIAL PRIMARY KEY,
            room_id INTEGER NOT NULL,
            seq INTEGER NOT NULL,
            type VARCHAR(30) NOT NULL,
            actor_id INTEGER,
            payload JSONB NOT NULL DEFAULT '{}',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            UNIQUE(room_id, seq)
          )
        `);
        await db.execute(`CREATE INDEX idx_game_events_room ON game_events(room_id)`);
      } catch (createErr) {
        if (!isGamesConcurrencyError(createErr)) throw createErr;
        console.log('game_events 表已由并发请求创建，跳过');
      }
      console.log('game_events 表创建成功');
    }
  } catch (error) {
    console.error('确保游戏平台表存在时出错:', error);
    throw error;
  }
}