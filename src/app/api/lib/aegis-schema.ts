/**
 * AEGIS 全自动反作弊系统 - 统一数据库表管理
 * Unified Database Schema Management
 * 
 * 确保所有表自动创建，字段完整，无bug
 */

import { getDb } from 'coze-coding-dev-sdk';

/**
 * 确保所有AEGIS表存在（统一入口）
 */
export async function ensureAegisTables(): Promise<void> {
  console.log('[AEGIS] 开始初始化数据库表...');
  
  const db = await getDb();
  
  // 按依赖顺序创建表
  await createRiskProfilesTable(db);
  await createBehaviorLogsTable(db);
  await createRiskEventsTable(db);
  await createRiskRulesTable(db);
  await createBlacklistTable(db);
  await createWhitelistTable(db);
  await createDeviceLogsTable(db);
  await createAutoDecisionsTable(db);
  await createUserRestrictionsTable(db);
  await createAppealsTable(db);
  await createFalsePositivesTable(db);
  await createCorrectionLogsTable(db);
  await createModelFeedbackTable(db);
  await createBehaviorBaselinesTable(db);
  await createRateLimitsTable(db);
  
  // 创建新功能表
  await createNewFeatureTables(db);
  
  console.log('[AEGIS] 数据库表初始化完成');
}

/**
 * 检查表健康状态
 */
export async function checkAegisTablesHealth(): Promise<{ table: string; exists: boolean; count: number }[]> {
  const db = await getDb();
  const tables = [
    'aegis_risk_profiles',
    'aegis_behavior_logs',
    'aegis_risk_events',
    'aegis_risk_rules',
    'aegis_blacklist',
    'aegis_whitelist',
    'aegis_device_logs',
    'aegis_auto_decisions',
    'aegis_user_restrictions',
    'aegis_appeals',
    'aegis_false_positives',
    'aegis_correction_logs',
    'aegis_model_feedback',
    'aegis_behavior_baselines',
    'aegis_rate_limits',
    // 新功能表
    'aegis_content_analysis_logs',
    'aegis_content_fingerprints',
    'aegis_spam_templates',
    'aegis_gang_detections',
    'aegis_water_army_detections',
    'aegis_honey_pots',
    'aegis_honey_pot_triggers',
    'aegis_delayed_decisions',
    'aegis_fake_data_profiles',
    'aegis_behavior_interferences'
  ];
  
  const results: { table: string; exists: boolean; count: number }[] = [];
  
  for (const table of tables) {
    try {
      const checkResult = await db.execute(`
        SELECT EXISTS (
          SELECT FROM information_schema.tables 
          WHERE table_name = '${table}'
        ) as exists
      `);
      
      const exists = (checkResult.rows[0] as any)?.exists || false;
      let count = 0;
      
      if (exists) {
        const countResult = await db.execute(`SELECT COUNT(*) as count FROM ${table}`);
        count = parseInt(String((countResult.rows[0] as any)?.count || 0));
      }
      
      results.push({ table, exists, count });
    } catch (error) {
      results.push({ table, exists: false, count: 0 });
    }
  }
  
  return results;
}

// ==================== 表创建函数 ====================

async function createRiskProfilesTable(db: any): Promise<void> {
  await db.execute(`
    CREATE TABLE IF NOT EXISTS aegis_risk_profiles (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL UNIQUE,
      
      risk_score DECIMAL(5,2) DEFAULT 0,
      risk_level VARCHAR(20) DEFAULT 'low',
      
      account_score DECIMAL(5,2) DEFAULT 0,
      behavior_score DECIMAL(5,2) DEFAULT 0,
      device_score DECIMAL(5,2) DEFAULT 0,
      content_score DECIMAL(5,2) DEFAULT 0,
      
      total_violations INTEGER DEFAULT 0,
      total_warnings INTEGER DEFAULT 0,
      total_bans INTEGER DEFAULT 0,
      
      first_risk_event TIMESTAMP,
      last_risk_event TIMESTAMP,
      last_score_update TIMESTAMP DEFAULT NOW(),
      
      improvement_suggestions TEXT,
      
      created_at TIMESTAMP DEFAULT NOW(),
      updated_at TIMESTAMP DEFAULT NOW()
    )
  `);
  
  // 创建索引（忽略已存在错误）
  try {
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_risk_profiles_user ON aegis_risk_profiles(user_id)`);
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_risk_profiles_level ON aegis_risk_profiles(risk_level)`);
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_risk_profiles_score ON aegis_risk_profiles(risk_score DESC)`);
  } catch (e) { /* 索引可能已存在 */ }
}

async function createBehaviorLogsTable(db: any): Promise<void> {
  await db.execute(`
    CREATE TABLE IF NOT EXISTS aegis_behavior_logs (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL,
      
      action VARCHAR(50) NOT NULL,
      action_detail TEXT,
      
      device_fingerprint VARCHAR(255),
      device_hash VARCHAR(64),
      ip_address VARCHAR(45),
      user_agent TEXT,
      
      is_suspicious BOOLEAN DEFAULT FALSE,
      risk_factors TEXT,
      
      risk_score DECIMAL(5,2),
      risk_level VARCHAR(20),
      auto_action VARCHAR(20),
      details JSONB,
      
      created_at TIMESTAMP DEFAULT NOW()
    )
  `);
  
  try {
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_behavior_logs_user ON aegis_behavior_logs(user_id)`);
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_behavior_logs_action ON aegis_behavior_logs(action)`);
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_behavior_logs_time ON aegis_behavior_logs(created_at)`);
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_behavior_logs_ip ON aegis_behavior_logs(ip_address)`);
  } catch (e) { /* 索引可能已存在 */ }
}

async function createRiskEventsTable(db: any): Promise<void> {
  await db.execute(`
    CREATE TABLE IF NOT EXISTS aegis_risk_events (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL,
      
      event_type VARCHAR(50) NOT NULL,
      event_level VARCHAR(20) NOT NULL,
      event_source VARCHAR(50),
      
      title VARCHAR(255) NOT NULL,
      description TEXT,
      evidence TEXT,
      
      related_type VARCHAR(50),
      related_id INTEGER,
      
      status VARCHAR(20) DEFAULT 'pending',
      action_taken VARCHAR(50),
      processed_by INTEGER,
      processed_at TIMESTAMP,
      review_result TEXT,
      
      score_impact INTEGER DEFAULT 0,
      
      created_at TIMESTAMP DEFAULT NOW()
    )
  `);
  
  try {
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_risk_events_user ON aegis_risk_events(user_id)`);
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_risk_events_type ON aegis_risk_events(event_type)`);
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_risk_events_level ON aegis_risk_events(event_level)`);
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_risk_events_status ON aegis_risk_events(status)`);
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_risk_events_time ON aegis_risk_events(created_at)`);
  } catch (e) { /* 索引可能已存在 */ }
}

async function createRiskRulesTable(db: any): Promise<void> {
  await db.execute(`
    CREATE TABLE IF NOT EXISTS aegis_risk_rules (
      id SERIAL PRIMARY KEY,
      
      rule_code VARCHAR(100) NOT NULL UNIQUE,
      rule_name VARCHAR(255) NOT NULL,
      rule_type VARCHAR(50) NOT NULL,
      description TEXT,
      
      conditions TEXT NOT NULL,
      score_impact INTEGER DEFAULT 0,
      action VARCHAR(50) DEFAULT 'warn',
      
      is_enabled BOOLEAN DEFAULT TRUE,
      priority INTEGER DEFAULT 100,
      
      trigger_count INTEGER DEFAULT 0,
      false_positive_count INTEGER DEFAULT 0,
      
      created_at TIMESTAMP DEFAULT NOW(),
      updated_at TIMESTAMP DEFAULT NOW()
    )
  `);
  
  try {
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_risk_rules_code ON aegis_risk_rules(rule_code)`);
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_risk_rules_type ON aegis_risk_rules(rule_type)`);
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_risk_rules_enabled ON aegis_risk_rules(is_enabled)`);
  } catch (e) { /* 索引可能已存在 */ }
  
  // 插入默认规则
  await insertDefaultRules(db);
}

async function insertDefaultRules(db: any): Promise<void> {
  const defaultRules = [
    { code: 'HIGH_FREQUENCY_POST', name: '高频发帖检测', type: 'frequency', conditions: '{"timeWindow":60,"maxCount":10}', impact: 15, action: 'restrict', priority: 100 },
    { code: 'HIGH_FREQUENCY_COMMENT', name: '高频评论检测', type: 'frequency', conditions: '{"timeWindow":60,"maxCount":30}', impact: 10, action: 'warn', priority: 100 },
    { code: 'HIGH_FREQUENCY_LIKE', name: '高频点赞检测', type: 'frequency', conditions: '{"timeWindow":60,"maxCount":50}', impact: 10, action: 'warn', priority: 100 },
    { code: 'DUPLICATE_CONTENT', name: '重复内容检测', type: 'content', conditions: '{"similarityThreshold":0.8}', impact: 20, action: 'restrict', priority: 90 },
    { code: 'SPAM_KEYWORDS', name: '垃圾关键词检测', type: 'content', conditions: '{"keywords":["加微信","QQ群","代理"]}', impact: 25, action: 'restrict', priority: 95 },
    { code: 'NEW_ACCOUNT_SURGE', name: '新账号异常活跃', type: 'behavior', conditions: '{"accountAgeHours":24,"maxActionsPerHour":20}', impact: 15, action: 'warn', priority: 80 },
    { code: 'SUSPICIOUS_LOGIN', name: '可疑登录检测', type: 'device', conditions: '{"maxDevicesPerDay":5}', impact: 20, action: 'warn', priority: 90 },
    { code: 'MUTUAL_INTERACTION', name: '互刷互赞检测', type: 'behavior', conditions: '{"interactionRatio":0.8}', impact: 30, action: 'restrict', priority: 85 }
  ];

  for (const rule of defaultRules) {
    try {
      await db.execute(`
        INSERT INTO aegis_risk_rules (rule_code, rule_name, rule_type, conditions, score_impact, action, priority)
        VALUES ('${rule.code}', '${rule.name}', '${rule.type}', '${rule.conditions}', ${rule.impact}, '${rule.action}', ${rule.priority})
        ON CONFLICT (rule_code) DO NOTHING
      `);
    } catch (e) { /* 忽略重复插入错误 */ }
  }
}

async function createBlacklistTable(db: any): Promise<void> {
  await db.execute(`
    CREATE TABLE IF NOT EXISTS aegis_blacklist (
      id SERIAL PRIMARY KEY,
      
      list_type VARCHAR(50) NOT NULL,
      target_value TEXT NOT NULL,
      
      reason TEXT NOT NULL,
      risk_event_id INTEGER,
      
      is_permanent BOOLEAN DEFAULT FALSE,
      expires_at TIMESTAMP,
      
      created_by INTEGER,
      created_at TIMESTAMP DEFAULT NOW(),
      
      UNIQUE(list_type, target_value)
    )
  `);

  // 辅助函数：添加列（如果不存在）
  const addColumnIfNotExists = async (columnName: string, columnDef: string) => {
    try {
      const checkResult = await db.execute(`
        SELECT column_name FROM information_schema.columns
        WHERE table_name = 'aegis_blacklist' AND column_name = '${columnName}'
      `);
      if (!checkResult.rows || checkResult.rows.length === 0) {
        await db.execute(`ALTER TABLE aegis_blacklist ADD COLUMN ${columnName} ${columnDef}`);
      }
    } catch (e) { /* 忽略错误 */ }
  };

  // 确保关键列存在
  await addColumnIfNotExists('list_type', "VARCHAR(50) NOT NULL DEFAULT 'user'");
  await addColumnIfNotExists('target_value', "TEXT NOT NULL DEFAULT ''");
  await addColumnIfNotExists('is_permanent', "BOOLEAN DEFAULT FALSE");
  await addColumnIfNotExists('expires_at', "TIMESTAMP");
  
  try {
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_blacklist_type ON aegis_blacklist(list_type)`);
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_blacklist_expires ON aegis_blacklist(expires_at)`);
  } catch (e) { /* 索引可能已存在 */ }
}

async function createWhitelistTable(db: any): Promise<void> {
  await db.execute(`
    CREATE TABLE IF NOT EXISTS aegis_whitelist (
      id SERIAL PRIMARY KEY,
      
      list_type VARCHAR(50) NOT NULL,
      target_value TEXT NOT NULL,
      
      reason TEXT,
      
      created_by INTEGER,
      created_at TIMESTAMP DEFAULT NOW(),
      
      UNIQUE(list_type, target_value)
    )
  `);
  
  try {
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_whitelist_type ON aegis_whitelist(list_type)`);
  } catch (e) { /* 索引可能已存在 */ }
}

async function createDeviceLogsTable(db: any): Promise<void> {
  await db.execute(`
    CREATE TABLE IF NOT EXISTS aegis_device_logs (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL,
      device_hash VARCHAR(64) NOT NULL,
      ip_address VARCHAR(45),
      user_agent TEXT,
      fingerprint_data JSONB,
      created_at TIMESTAMP DEFAULT NOW()
    )
  `);
  
  try {
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_device_logs_user ON aegis_device_logs(user_id)`);
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_device_logs_hash ON aegis_device_logs(device_hash)`);
  } catch (e) { /* 索引可能已存在 */ }
}

async function createAutoDecisionsTable(db: any): Promise<void> {
  await db.execute(`
    CREATE TABLE IF NOT EXISTS aegis_auto_decisions (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL,
      
      action VARCHAR(20) NOT NULL,
      reason TEXT,
      
      risk_score DECIMAL(5,2),
      confidence DECIMAL(3,2),
      
      restrictions TEXT[],
      expires_at TIMESTAMP,
      
      auto_processed BOOLEAN DEFAULT TRUE,
      appealed BOOLEAN DEFAULT FALSE,
      
      created_at TIMESTAMP DEFAULT NOW()
    )
  `);
  
  try {
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_auto_decisions_user ON aegis_auto_decisions(user_id)`);
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_auto_decisions_action ON aegis_auto_decisions(action)`);
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_auto_decisions_time ON aegis_auto_decisions(created_at)`);
  } catch (e) { /* 索引可能已存在 */ }
}

async function createUserRestrictionsTable(db: any): Promise<void> {
  await db.execute(`
    CREATE TABLE IF NOT EXISTS aegis_user_restrictions (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL,
      
      restriction_type VARCHAR(50) NOT NULL,
      reason TEXT NOT NULL,
      restricted_by INTEGER NOT NULL,
      
      is_permanent BOOLEAN DEFAULT FALSE,
      expires_at TIMESTAMP,
      
      created_at TIMESTAMP DEFAULT NOW(),
      UNIQUE(user_id, restriction_type)
    )
  `);
  
  try {
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_user_restrictions_user ON aegis_user_restrictions(user_id)`);
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_user_restrictions_type ON aegis_user_restrictions(restriction_type)`);
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_user_restrictions_expires ON aegis_user_restrictions(expires_at)`);
  } catch (e) { /* 索引可能已存在 */ }
}

async function createAppealsTable(db: any): Promise<void> {
  await db.execute(`
    CREATE TABLE IF NOT EXISTS aegis_appeals (
      id SERIAL PRIMARY KEY,
      
      user_id INTEGER NOT NULL,
      decision_id INTEGER,
      risk_event_id INTEGER,
      
      reason TEXT NOT NULL,
      evidence TEXT,
      
      status VARCHAR(20) DEFAULT 'pending',
      
      reviewed_by INTEGER,
      review_note TEXT,
      processed_at TIMESTAMP,
      
      created_at TIMESTAMP DEFAULT NOW()
    )
  `);
  
  try {
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_appeals_user ON aegis_appeals(user_id)`);
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_appeals_status ON aegis_appeals(status)`);
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_appeals_decision ON aegis_appeals(decision_id)`);
  } catch (e) { /* 索引可能已存在 */ }
}

async function createFalsePositivesTable(db: any): Promise<void> {
  await db.execute(`
    CREATE TABLE IF NOT EXISTS aegis_false_positives (
      id SERIAL PRIMARY KEY,
      
      user_id INTEGER NOT NULL,
      indicator_type VARCHAR(50) NOT NULL,
      
      details JSONB,
      confidence DECIMAL(3,2),
      corrected BOOLEAN DEFAULT FALSE,
      
      created_at TIMESTAMP DEFAULT NOW()
    )
  `);
  
  try {
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_false_positives_user ON aegis_false_positives(user_id)`);
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_false_positives_type ON aegis_false_positives(indicator_type)`);
  } catch (e) { /* 索引可能已存在 */ }
}

async function createCorrectionLogsTable(db: any): Promise<void> {
  await db.execute(`
    CREATE TABLE IF NOT EXISTS aegis_correction_logs (
      id SERIAL PRIMARY KEY,
      
      user_id INTEGER NOT NULL,
      action_type VARCHAR(50) NOT NULL,
      reason TEXT,
      
      auto_triggered BOOLEAN,
      details JSONB,
      
      created_at TIMESTAMP DEFAULT NOW()
    )
  `);
  
  try {
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_correction_logs_user ON aegis_correction_logs(user_id)`);
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_correction_logs_type ON aegis_correction_logs(action_type)`);
  } catch (e) { /* 索引可能已存在 */ }
}

async function createModelFeedbackTable(db: any): Promise<void> {
  await db.execute(`
    CREATE TABLE IF NOT EXISTS aegis_model_feedback (
      id SERIAL PRIMARY KEY,
      
      feature_name VARCHAR(100) NOT NULL,
      false_positive_rate DECIMAL(5,4),
      suggested_weight_adjustment DECIMAL(5,4),
      
      sample_size INTEGER,
      applied BOOLEAN DEFAULT FALSE,
      
      created_at TIMESTAMP DEFAULT NOW()
    )
  `);
  
  try {
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_model_feedback_feature ON aegis_model_feedback(feature_name)`);
  } catch (e) { /* 索引可能已存在 */ }
}

async function createBehaviorBaselinesTable(db: any): Promise<void> {
  await db.execute(`
    CREATE TABLE IF NOT EXISTS aegis_behavior_baselines (
      id SERIAL PRIMARY KEY,
      
      user_id INTEGER UNIQUE NOT NULL,
      metrics JSONB,
      
      last_updated TIMESTAMP DEFAULT NOW(),
      sample_size INTEGER DEFAULT 0,
      confidence DECIMAL(3,2) DEFAULT 0
    )
  `);
  
  try {
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_behavior_baselines_user ON aegis_behavior_baselines(user_id)`);
  } catch (e) { /* 索引可能已存在 */ }
}

async function createRateLimitsTable(db: any): Promise<void> {
  await db.execute(`
    CREATE TABLE IF NOT EXISTS aegis_rate_limits (
      id SERIAL PRIMARY KEY,
      
      identifier VARCHAR(255) NOT NULL,
      request_count INTEGER DEFAULT 1,
      window_start TIMESTAMP DEFAULT NOW(),
      
      created_at TIMESTAMP DEFAULT NOW()
    )
  `);
  
  try {
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_rate_limits_identifier ON aegis_rate_limits(identifier)`);
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_rate_limits_window ON aegis_rate_limits(window_start)`);
  } catch (e) { /* 索引可能已存在 */ }
}

// ==================== 新功能数据表 ====================

async function createContentAnalysisLogsTable(db: any): Promise<void> {
  await db.execute(`
    CREATE TABLE IF NOT EXISTS aegis_content_analysis_logs (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL,
      content_hash VARCHAR(64),
      content_preview TEXT,
      
      ai_score DECIMAL(5,2) DEFAULT 0,
      spam_score DECIMAL(5,2) DEFAULT 0,
      plagiarism_score DECIMAL(5,2) DEFAULT 0,
      
      confidence DECIMAL(3,2) DEFAULT 0,
      passed_verification BOOLEAN DEFAULT TRUE,
      
      created_at TIMESTAMP DEFAULT NOW()
    )
  `);
  
  try {
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_content_analysis_user ON aegis_content_analysis_logs(user_id)`);
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_content_analysis_hash ON aegis_content_analysis_logs(content_hash)`);
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_content_analysis_time ON aegis_content_analysis_logs(created_at)`);
  } catch (e) { /* 索引可能已存在 */ }
}

async function createContentFingerprintsTable(db: any): Promise<void> {
  await db.execute(`
    CREATE TABLE IF NOT EXISTS aegis_content_fingerprints (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL,
      content TEXT,
      fingerprint VARCHAR(64) NOT NULL,
      
      content_type VARCHAR(50),
      similarity_checked BOOLEAN DEFAULT FALSE,
      
      created_at TIMESTAMP DEFAULT NOW()
    )
  `);
  
  try {
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_content_fingerprint_user ON aegis_content_fingerprints(user_id)`);
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_content_fingerprint_hash ON aegis_content_fingerprints(fingerprint)`);
  } catch (e) { /* 索引可能已存在 */ }
}

async function createSpamTemplatesTable(db: any): Promise<void> {
  await db.execute(`
    CREATE TABLE IF NOT EXISTS aegis_spam_templates (
      id VARCHAR(50) PRIMARY KEY,
      pattern TEXT NOT NULL,
      category VARCHAR(50) NOT NULL,
      keywords JSONB,
      is_active BOOLEAN DEFAULT TRUE,
      match_count INTEGER DEFAULT 0,
      
      created_at TIMESTAMP DEFAULT NOW(),
      updated_at TIMESTAMP DEFAULT NOW()
    )
  `);
  
  try {
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_spam_templates_category ON aegis_spam_templates(category)`);
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_spam_templates_active ON aegis_spam_templates(is_active)`);
  } catch (e) { /* 索引可能已存在 */ }
}

async function createGangDetectionsTable(db: any): Promise<void> {
  await db.execute(`
    CREATE TABLE IF NOT EXISTS aegis_gang_detections (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL,
      gang_type VARCHAR(50) NOT NULL,
      members_count INTEGER DEFAULT 0,
      evidence_count INTEGER DEFAULT 0,
      
      confidence DECIMAL(3,2) DEFAULT 0,
      evidence_details JSONB,
      
      status VARCHAR(20) DEFAULT 'detected',
      processed_at TIMESTAMP,
      
      created_at TIMESTAMP DEFAULT NOW()
    )
  `);
  
  try {
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_gang_detections_user ON aegis_gang_detections(user_id)`);
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_gang_detections_type ON aegis_gang_detections(gang_type)`);
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_gang_detections_time ON aegis_gang_detections(created_at)`);
  } catch (e) { /* 索引可能已存在 */ }
}

async function createWaterArmyDetectionsTable(db: any): Promise<void> {
  await db.execute(`
    CREATE TABLE IF NOT EXISTS aegis_water_army_detections (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL,
      water_army_type VARCHAR(50) NOT NULL,
      
      confidence DECIMAL(3,2) DEFAULT 0,
      features JSONB,
      evidence JSONB,
      
      status VARCHAR(20) DEFAULT 'detected',
      processed_at TIMESTAMP,
      
      created_at TIMESTAMP DEFAULT NOW()
    )
  `);
  
  try {
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_water_army_user ON aegis_water_army_detections(user_id)`);
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_water_army_type ON aegis_water_army_detections(water_army_type)`);
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_water_army_time ON aegis_water_army_detections(created_at)`);
  } catch (e) { /* 索引可能已存在 */ }
}

async function createHoneyPotsTables(db: any): Promise<void> {
  // 蜜罐配置表
  await db.execute(`
    CREATE TABLE IF NOT EXISTS aegis_honey_pots (
      id VARCHAR(50) PRIMARY KEY,
      path VARCHAR(255) NOT NULL,
      method VARCHAR(10) NOT NULL,
      response VARCHAR(20) NOT NULL,
      trap_action VARCHAR(20),
      priority INTEGER DEFAULT 50,
      enabled BOOLEAN DEFAULT TRUE,
      
      trigger_count INTEGER DEFAULT 0,
      
      created_at TIMESTAMP DEFAULT NOW(),
      updated_at TIMESTAMP DEFAULT NOW()
    )
  `);
  
  // 蜜罐触发记录表
  await db.execute(`
    CREATE TABLE IF NOT EXISTS aegis_honey_pot_triggers (
      id SERIAL PRIMARY KEY,
      trap_id VARCHAR(50) NOT NULL,
      ip VARCHAR(45) NOT NULL,
      user_agent TEXT,
      path VARCHAR(255),
      method VARCHAR(10),
      headers JSONB,
      body TEXT,
      suspicion_score DECIMAL(5,2) DEFAULT 0,
      
      created_at TIMESTAMP DEFAULT NOW()
    )
  `);
  
  try {
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_honey_pots_path ON aegis_honey_pots(path)`);
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_honey_pot_traps_trap ON aegis_honey_pot_triggers(trap_id)`);
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_honey_pot_traps_ip ON aegis_honey_pot_triggers(ip)`);
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_honey_pot_traps_time ON aegis_honey_pot_triggers(created_at)`);
  } catch (e) { /* 索引可能已存在 */ }
}

async function createDelayedDecisionsTable(db: any): Promise<void> {
  await db.execute(`
    CREATE TABLE IF NOT EXISTS aegis_delayed_decisions (
      id VARCHAR(50) PRIMARY KEY,
      user_id INTEGER NOT NULL,
      action VARCHAR(100) NOT NULL,
      original_risk DECIMAL(5,2) DEFAULT 0,
      collected_data JSONB,
      
      final_decision VARCHAR(20),
      decided_at TIMESTAMP,
      
      collected_at TIMESTAMP DEFAULT NOW(),
      created_at TIMESTAMP DEFAULT NOW()
    )
  `);
  
  try {
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_delayed_decisions_user ON aegis_delayed_decisions(user_id)`);
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_delayed_decisions_final ON aegis_delayed_decisions(final_decision)`);
  } catch (e) { /* 索引可能已存在 */ }
}

async function createFakeDataProfilesTable(db: any): Promise<void> {
  await db.execute(`
    CREATE TABLE IF NOT EXISTS aegis_fake_data_profiles (
      id SERIAL PRIMARY KEY,
      user_id INTEGER UNIQUE NOT NULL,
      fake_posts INTEGER DEFAULT 0,
      fake_comments INTEGER DEFAULT 0,
      fake_likes INTEGER DEFAULT 0,
      fake_followers INTEGER DEFAULT 0,
      
      last_injected TIMESTAMP,
      
      created_at TIMESTAMP DEFAULT NOW(),
      updated_at TIMESTAMP DEFAULT NOW()
    )
  `);
  
  try {
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_fake_data_user ON aegis_fake_data_profiles(user_id)`);
  } catch (e) { /* 索引可能已存在 */ }
}

async function createBehaviorInterferencesTable(db: any): Promise<void> {
  await db.execute(`
    CREATE TABLE IF NOT EXISTS aegis_behavior_interferences (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL,
      interference_type VARCHAR(50) NOT NULL,
      
      params JSONB,
      result VARCHAR(20),
      
      created_at TIMESTAMP DEFAULT NOW()
    )
  `);
  
  try {
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_behavior_interferences_user ON aegis_behavior_interferences(user_id)`);
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_behavior_interferences_type ON aegis_behavior_interferences(interference_type)`);
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_behavior_interferences_time ON aegis_behavior_interferences(created_at)`);
  } catch (e) { /* 索引可能已存在 */ }
}

/**
 * 确保所有新功能表存在
 */
export async function ensureNewFeatureTables(): Promise<void> {
  const db = await getDb();
  await createNewFeatureTables(db);
}

// 创建高级分析日志表
async function createAdvancedAnalysisLogsTable(db: any): Promise<void> {
  await db.execute(`
    CREATE TABLE IF NOT EXISTS aegis_advanced_analysis_logs (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL,
      risk_score DECIMAL(5,2) DEFAULT 0,
      risk_level VARCHAR(20),
      final_decision VARCHAR(20),
      details JSONB,
      created_at TIMESTAMP DEFAULT NOW()
    )
  `);
  
  try {
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_advanced_logs_user ON aegis_advanced_analysis_logs(user_id)`);
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_advanced_logs_time ON aegis_advanced_analysis_logs(created_at)`);
  } catch (e) { /* 索引可能已存在 */ }
}

// 更新创建新功能表函数
async function createNewFeatureTables(db: any): Promise<void> {
  // AI内容分析日志
  await createContentAnalysisLogsTable(db);
  // 内容指纹表
  await createContentFingerprintsTable(db);
  // 垃圾信息模板库
  await createSpamTemplatesTable(db);
  // 团伙检测记录
  await createGangDetectionsTable(db);
  // 水军检测记录
  await createWaterArmyDetectionsTable(db);
  // 蜜罐系统
  await createHoneyPotsTables(db);
  // 延迟决策
  await createDelayedDecisionsTable(db);
  // 假数据注入
  await createFakeDataProfilesTable(db);
  // 行为干扰
  await createBehaviorInterferencesTable(db);
  // 高级分析日志
  await createAdvancedAnalysisLogsTable(db);
}
