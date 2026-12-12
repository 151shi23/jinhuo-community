import { getDb } from 'coze-coding-dev-sdk';

/**
 * 确保防刷屏相关表存在
 */
export async function ensureAntiSpamTables() {
  const db = await getDb();
  
  await db.execute(`
    CREATE TABLE IF NOT EXISTS channel_pro_message_rate_limits (
      id SERIAL PRIMARY KEY,
      channel_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      window_start TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      message_count INTEGER DEFAULT 0,
      UNIQUE(channel_id, user_id, window_start)
    )
  `);

  await db.execute(`
    CREATE TABLE IF NOT EXISTS channel_pro_spam_rules (
      id SERIAL PRIMARY KEY,
      channel_id INTEGER NOT NULL,
      rule_type VARCHAR(50) NOT NULL,  -- frequency, duplicate, image_frequency, link_frequency
      max_value INTEGER NOT NULL,
      time_window INTEGER DEFAULT 60,  -- 时间窗口（秒）
      auto_mute_duration INTEGER DEFAULT 0,  -- 自动禁言时长（分钟）
      is_active BOOLEAN DEFAULT true,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(channel_id, rule_type)
    )
  `);

  // 插入默认规则
  await db.execute(`
    INSERT INTO channel_pro_spam_rules (channel_id, rule_type, max_value, time_window, auto_mute_duration)
    VALUES (0, 'frequency', 10, 60, 30)
    ON CONFLICT (channel_id, rule_type) DO NOTHING
  `);

  await db.execute(`
    INSERT INTO channel_pro_spam_rules (channel_id, rule_type, max_value, time_window, auto_mute_duration)
    VALUES (0, 'duplicate', 3, 300, 60)
    ON CONFLICT (channel_id, rule_type) DO NOTHING
  `);

  // 创建索引
  await db.execute(`CREATE INDEX IF NOT EXISTS idx_rate_limits_channel_user ON channel_pro_message_rate_limits(channel_id, user_id)`);
  await db.execute(`CREATE INDEX IF NOT EXISTS idx_rate_limits_window ON channel_pro_message_rate_limits(window_start)`);
}

/**
 * 检查用户消息频率
 * @param channelId 频道ID
 * @param userId 用户ID
 * @returns { allowed: boolean, reason?: string, currentCount?: number }
 */
export async function checkMessageFrequency(
  channelId: number,
  userId: number
): Promise<{ allowed: boolean; reason?: string; currentCount?: number }> {
  const db = await getDb();

  try {
    // 清理过期记录（5分钟前）
    await db.execute(`
      DELETE FROM channel_pro_message_rate_limits 
      WHERE window_start < NOW() - INTERVAL '5 minutes'
    `);

    // 获取当前窗口的记录
    const result = await db.execute(`
      SELECT message_count FROM channel_pro_message_rate_limits
      WHERE channel_id = ${channelId} AND user_id = ${userId}
      ORDER BY window_start DESC LIMIT 1
    `);

    const currentRecord = result.rows[0] as any;
    const currentCount = currentRecord?.message_count || 0;

    // 获取规则（优先使用频道自定义规则，否则使用全局规则）
    const ruleResult = await db.execute(`
      SELECT max_value, time_window FROM channel_pro_spam_rules
      WHERE (channel_id = ${channelId} OR channel_id = 0)
        AND rule_type = 'frequency' AND is_active = true
      ORDER BY channel_id DESC LIMIT 1
    `);

    const rule = ruleResult.rows[0] as any;
    const maxMessages = rule?.max_value || 10;

    if (currentCount >= maxMessages) {
      return {
        allowed: false,
        reason: `发送频率过快，请稍后再试（${maxMessages}条/分钟）`,
        currentCount
      };
    }

    // 增加计数
    if (currentRecord) {
      await db.execute(`
        UPDATE channel_pro_message_rate_limits
        SET message_count = message_count + 1
        WHERE channel_id = ${channelId} AND user_id = ${userId}
          AND window_start = '${currentRecord.window_start}'
      `);
    } else {
      await db.execute(`
        INSERT INTO channel_pro_message_rate_limits (channel_id, user_id, message_count)
        VALUES (${channelId}, ${userId}, 1)
      `);
    }

    return { allowed: true, currentCount: currentCount + 1 };
  } catch (error) {
    console.error('检查消息频率失败:', error);
    // 出错时允许发送
    return { allowed: true, currentCount: 0 };
  }
}

/**
 * 检查重复消息
 * @param channelId 频道ID
 * @param userId 用户ID
 * @param content 消息内容
 * @returns { allowed: boolean, reason?: string }
 */
export async function checkDuplicateMessage(
  channelId: number,
  userId: number,
  content: string
): Promise<{ allowed: boolean; reason?: string }> {
  const db = await getDb();

  try {
    // 清理5分钟前的记录
    await db.execute(`
      DELETE FROM channel_pro_chat_messages
      WHERE created_at < NOW() - INTERVAL '5 minutes' AND message_type = 'recalled'
    `);

    // 检查最近5分钟内是否发送过相同内容
    const result = await db.execute(`
      SELECT COUNT(*) as count FROM channel_pro_chat_messages
      WHERE channel_id = ${channelId} AND user_id = ${userId}
        AND content = '${content.replace(/'/g, "''")}'
        AND created_at > NOW() - INTERVAL '5 minutes'
    `);

    const count = parseInt((result.rows[0] as any)?.count || 0);

    if (count >= 3) {
      return {
        allowed: false,
        reason: '请勿重复发送相同内容'
      };
    }

    return { allowed: true };
  } catch (error) {
    console.error('检查重复消息失败:', error);
    return { allowed: true };
  }
}

/**
 * 检查敏感词
 * @param content 消息内容
 * @returns { allowed: boolean, filteredContent?: string }
 */
export function checkSensitiveWords(content: string): { allowed: boolean; filteredContent?: string } {
  // 这里可以扩展更多敏感词
  const sensitiveWords = [
    '垃圾', '诈骗', '钓鱼', '刷屏', '广告', '兼职',
    '刷单', '博彩', '赌博', '网贷', '高利贷'
  ];

  let filteredContent = content;
  let foundSensitive = false;

  for (const word of sensitiveWords) {
    const regex = new RegExp(word, 'gi');
    if (regex.test(content)) {
      foundSensitive = true;
      filteredContent = filteredContent.replace(regex, '*'.repeat(word.length));
    }
  }

  if (foundSensitive) {
    return { allowed: false, filteredContent };
  }

  return { allowed: true };
}

/**
 * 重置用户消息计数（用于测试或管理员手动重置）
 */
export async function resetUserMessageCount(channelId: number, userId: number) {
  const db = await getDb();
  await db.execute(`
    DELETE FROM channel_pro_message_rate_limits
    WHERE channel_id = ${channelId} AND user_id = ${userId}
  `);
}
