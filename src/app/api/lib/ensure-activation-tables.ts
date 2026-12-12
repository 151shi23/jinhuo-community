import { getDb } from 'coze-coding-dev-sdk';
import { toRows } from '@/lib/db/rows';

type AppDatabase = Awaited<ReturnType<typeof getDb>>;

/**
 * 激活码系统相关表（签到激活码 + 安卓 App 接入）
 *
 * 表清单：
 * - activation_codes           激活码主表（状态机 active/locked/redeemed/revoked）
 *                              来源 source：checkin=用户签到实时生成 / admin_batch=管理员批量预生成
 *                              管理员批量生成的码 user_id 为 NULL（入池待领取），签到时自动分配
 * - activation_code_batches    管理员批量生成批次记录
 * - activation_checkins        每日签到记录（UNIQUE user+date 保证一天一码）
 * - app_clients                安卓 App 接入凭证（APP_ID / APP_SECRET）
 * - app_nonce_records          签名防重放 nonce（一次性消费）
 * - app_activation_logs        App 端操作审计日志
 *
 * 并发安全：Next dev 存在多 worker，并发 CREATE TABLE/INDEX 会在
 * pg_class_relname_nsp_index 上产生唯一约束冲突，因此使用全局行锁表
 * activation_mig_lock 互斥（与 AEGIS aegis_mig_lock 相同模式；
 * advisory lock 绑定池内连接会泄漏，勿用）。
 */

let ensured = false;
let ensureInFlight: Promise<void> | null = null;
let lastVerifiedAt = 0;

/** 校验重放窗口（毫秒）：该窗口内的重复调用直接放行，超时后做一次轻量存在性校验 */
const VERIFY_INTERVAL_MS = 10_000;

/**
 * 核心表存在性自愈校验：
 * 长驻进程内存中的 ensured 标记可能因外部环境变化（数据库重置/换库）失效，
 * 通过 information_schema 轻量校验核心表是否齐全，缺失则回落到完整迁移流程重建。
 */
async function verifyCoreTables(db: AppDatabase): Promise<boolean> {
  const rows = toRows(
    await db.execute(
      `SELECT COUNT(*) AS n FROM information_schema.tables
       WHERE table_schema = 'public' AND table_name IN (
         'activation_codes', 'activation_code_batches', 'activation_checkins',
         'app_clients', 'app_nonce_records', 'app_activation_logs'
       )`
    )
  );
  return parseInt(String(rows[0]?.n || '0'), 10) >= 6;
}

export async function ensureActivationTables(): Promise<void> {
  if (ensured && Date.now() - lastVerifiedAt < VERIFY_INTERVAL_MS) return;
  if (ensureInFlight) return ensureInFlight;
  ensureInFlight = doEnsure().finally(() => {
    ensureInFlight = null;
  });
  return ensureInFlight;
}

async function doEnsure(): Promise<void> {
  const db = await getDb();

  // 快速路径：核心表齐全，直接标记完成（幂等，无锁开销）
  const healthy = await verifyCoreTables(db).catch(() => false);
  if (healthy) {
    ensured = true;
    lastVerifiedAt = Date.now();
    return;
  }

  // 跨进程互斥行锁
  await db.execute(
    `CREATE TABLE IF NOT EXISTS activation_mig_lock (id INT PRIMARY KEY, locked_at TIMESTAMP NOT NULL DEFAULT NOW())`
  );
  await db.execute(`DELETE FROM activation_mig_lock WHERE locked_at < NOW() - INTERVAL '2 minutes'`);
  const lockRows = toRows(
    await db.execute(`INSERT INTO activation_mig_lock (id) VALUES (1) ON CONFLICT (id) DO NOTHING RETURNING id`)
  );

  if (lockRows.length === 0) {
    // 其他 worker 正在建表：轮询等待完成（以最后一张表存在为准）
    for (let i = 0; i < 20; i++) {
      await new Promise((r) => setTimeout(r, 500));
      const done = toRows(
        await db.execute(
          `SELECT 1 FROM information_schema.tables WHERE table_name = 'app_activation_logs' LIMIT 1`
        )
      );
      if (done.length > 0) {
        ensured = true;
        lastVerifiedAt = Date.now();
        return;
      }
    }
    console.error('[activation] 等待其他 worker 建表超时，继续以业务层容错执行');
    return;
  }

  try {
    await createAllTables(db);
    await ensurePatchColumns(db);
    await seedDefaultAppClient(db);
    ensured = true;
    lastVerifiedAt = Date.now();
  } finally {
    await db.execute(`DELETE FROM activation_mig_lock WHERE id = 1`).catch(() => {});
  }
}

/**
 * 幂等补列 + 批次表（支持老库平滑升级）
 * - activation_codes.user_id 允许 NULL：管理员批量生成的码入池待领取，无归属账号
 * - source: checkin（用户签到实时生成）| admin_batch（管理员批量预生成）
 * - generated_by: 批量生成的管理员 user_id（追溯"哪个管理员生成了这批码"）
 * - batch_id: 所属批次（activation_code_batches.id）
 */
async function ensurePatchColumns(db: AppDatabase) {
  const colRows = toRows(
    await db.execute(
      `SELECT column_name FROM information_schema.columns WHERE table_name = 'activation_codes'`
    )
  );
  const cols = new Set(colRows.map((r) => String(r.column_name)));

  if (!cols.has('source')) {
    await db.execute(
      `ALTER TABLE activation_codes ADD COLUMN source VARCHAR(16) NOT NULL DEFAULT 'checkin'`
    );
  }
  if (!cols.has('generated_by')) {
    await db.execute(`ALTER TABLE activation_codes ADD COLUMN generated_by INTEGER`);
  }
  if (!cols.has('batch_id')) {
    await db.execute(`ALTER TABLE activation_codes ADD COLUMN batch_id INTEGER`);
  }

  // user_id 由 NOT NULL 放开为可空（仅老库需要执行一次）
  const nullableRows = toRows(
    await db.execute(
      `SELECT is_nullable FROM information_schema.columns
       WHERE table_name = 'activation_codes' AND column_name = 'user_id' LIMIT 1`
    )
  );
  if (nullableRows[0] && String(nullableRows[0].is_nullable) === 'NO') {
    await db.execute(`ALTER TABLE activation_codes ALTER COLUMN user_id DROP NOT NULL`);
  }

  // 管理员批量生成批次表
  await db.execute(`
    CREATE TABLE IF NOT EXISTS activation_code_batches (
      id SERIAL PRIMARY KEY,
      admin_id INTEGER NOT NULL,
      feature VARCHAR(64) NOT NULL DEFAULT 'default',
      quantity INTEGER NOT NULL,
      note VARCHAR(255) NOT NULL DEFAULT '',
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await db.execute(
    `CREATE INDEX IF NOT EXISTS idx_activation_codes_batch ON activation_codes(batch_id)`
  );
  await db.execute(
    `CREATE INDEX IF NOT EXISTS idx_activation_codes_source ON activation_codes(source)`
  );
  // 码池部分索引：加速"签到时从池中分配未领取码"的查询
  await db.execute(
    `CREATE INDEX IF NOT EXISTS idx_activation_codes_pool
     ON activation_codes(status, id) WHERE user_id IS NULL AND source = 'admin_batch'`
  );
}

async function createAllTables(db: AppDatabase) {
  await db.execute(`
    CREATE TABLE IF NOT EXISTS activation_codes (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL,
      code VARCHAR(20) NOT NULL UNIQUE,
      code_hash VARCHAR(64) NOT NULL UNIQUE,
      feature VARCHAR(64) NOT NULL DEFAULT 'default',
      status VARCHAR(16) NOT NULL DEFAULT 'active',
      checkin_date DATE NOT NULL,
      locked_at TIMESTAMP,
      lock_expires_at TIMESTAMP,
      operation_token_hash VARCHAR(64),
      operation_id VARCHAR(128),
      released_count INTEGER NOT NULL DEFAULT 0,
      redeem_count INTEGER NOT NULL DEFAULT 0,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      redeemed_at TIMESTAMP
    )
  `);
  await db.execute(`CREATE INDEX IF NOT EXISTS idx_activation_codes_user ON activation_codes(user_id)`);
  await db.execute(`CREATE INDEX IF NOT EXISTS idx_activation_codes_status ON activation_codes(status)`);
  await db.execute(`CREATE INDEX IF NOT EXISTS idx_activation_codes_date ON activation_codes(checkin_date)`);

  await db.execute(`
    CREATE TABLE IF NOT EXISTS activation_checkins (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL,
      checkin_date DATE NOT NULL,
      code_id INTEGER,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT uq_activation_checkins_user_date UNIQUE (user_id, checkin_date)
    )
  `);
  await db.execute(`CREATE INDEX IF NOT EXISTS idx_activation_checkins_user ON activation_checkins(user_id)`);

  await db.execute(`
    CREATE TABLE IF NOT EXISTS app_clients (
      id SERIAL PRIMARY KEY,
      app_id VARCHAR(64) NOT NULL UNIQUE,
      app_secret VARCHAR(128) NOT NULL,
      name VARCHAR(128) NOT NULL DEFAULT '',
      status VARCHAR(16) NOT NULL DEFAULT 'active',
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await db.execute(`
    CREATE TABLE IF NOT EXISTS app_nonce_records (
      nonce VARCHAR(80) PRIMARY KEY,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await db.execute(`
    CREATE TABLE IF NOT EXISTS app_activation_logs (
      id SERIAL PRIMARY KEY,
      code_id INTEGER,
      user_id INTEGER,
      action VARCHAR(24) NOT NULL,
      success BOOLEAN NOT NULL DEFAULT TRUE,
      app_id VARCHAR(64),
      ip VARCHAR(64),
      detail VARCHAR(255),
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);
  await db.execute(`CREATE INDEX IF NOT EXISTS idx_app_activation_logs_code ON app_activation_logs(code_id)`);
  await db.execute(`CREATE INDEX IF NOT EXISTS idx_app_activation_logs_action ON app_activation_logs(action)`);

  // 概率性清理过期 nonce（重放窗口 5 分钟，15 分钟足够保险）
  if (Math.random() < 0.1) {
    try {
      await db.execute(`DELETE FROM app_nonce_records WHERE created_at < NOW() - INTERVAL '15 minutes'`);
    } catch {
      // 清理失败不影响主流程
    }
  }
}

/**
 * 首次部署时自动创建一个默认 App 客户端，
 * 管理员可通过 /api/admin/app-clients 查看凭证
 */
async function seedDefaultAppClient(db: AppDatabase) {
  try {
    const existing = toRows(await db.execute(`SELECT id FROM app_clients LIMIT 1`));
    if (existing.length > 0) return;
    const { generateAppCredentials } = await import('@/lib/activation/core');
    const { appId, appSecret } = generateAppCredentials();
    await db.execute(
      `INSERT INTO app_clients (app_id, app_secret, name) VALUES ('${appId}', '${appSecret}', '默认安卓应用')`
    );
    console.log('[activation] 已创建默认 App 客户端:', appId);
  } catch (e) {
    console.error('[activation] 种子默认 App 客户端失败:', e);
  }
}
