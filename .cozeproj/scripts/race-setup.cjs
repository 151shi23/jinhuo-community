/* 联机端到端准备：确保测试账号 B 存在（peer for race e2e） */
const { getDb } = require('coze-coding-dev-sdk');
const bcrypt = require('bcryptjs');
(async () => {
  const db = await getDb();
  const em = 'race-e2e-b@example.com';
  const dup = await db.execute(`SELECT id, email FROM users WHERE email='${em}'`);
  if (dup.rows && dup.rows.length) { console.log('B 已存在 id:', JSON.stringify(dup.rows[0])); process.exit(0); }
  const hash = bcrypt.hashSync((process.env.E2E_PASSWORD || ''), 10);
  const ins = await db.execute(`INSERT INTO users (email, password_hash, nickname, created_at) VALUES ('${em}','${hash}','竞速B',NOW()) RETURNING id`);
  console.log('B 新插 id:', JSON.stringify(ins.rows));
  process.exit(0);
})().catch(e => { console.error('FATAL', e.message); process.exit(1); });