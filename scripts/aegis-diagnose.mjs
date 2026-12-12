import { SignJWT } from 'jose';
import pg from 'pg';

const SECRET = new TextEncoder().encode('your-super-secret-jwt-key-change-in-production');
const UA = ['Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/126.0 Safari/537.36'];

async function token(userId) {
  return await new SignJWT({ userId }).setProtectedHeader({ alg: 'HS256' }).setIssuedAt().setExpirationTime('7d').sign(SECRET);
}

async function api(path, opts = {}) {
  const r = await fetch('http://localhost:5000' + path, {
    ...opts,
    headers: { 'user-agent': UA[0], 'sec-fetch-site': 'same-origin', 'sec-fetch-mode': 'cors', ...(opts.headers || {}) },
  });
  const ct = r.headers.get('content-type') || '';
  const text = await r.text();
  return { status: r.status, json: ct.includes('json') ? JSON.parse(text) : text.slice(0, 120) };
}

const pgConf = process.env.DATABASE_URL || process.env.PGURL || process.env.POSTGRES_URL;
const client = new pg.Client({ connectionString: pgConf, ssl: pgConf && pgConf.includes('sslmode') ? { rejectUnauthorized: false } : undefined });
await client.connect();

const q = async (sql) => (await client.query(sql)).rows;
console.log('== DB ==');
console.log('users:', JSON.stringify(await q("SELECT count(*)::int AS n FROM users")));
console.log('admin:', JSON.stringify(await q("SELECT id, email FROM users WHERE role='admin' LIMIT 3")));
console.log('tables:', JSON.stringify(await q("SELECT tablename FROM pg_tables WHERE schemaname='public' AND tablename LIKE 'aegis%' ORDER BY tablename")));
console.log('old_tables:', JSON.stringify(await q("SELECT tablename FROM pg_tables WHERE schemaname='public' AND tablename IN ('user_feature_restrictions','aegis_learning_data','aegis_behavior_patterns','aegis_model_history','aegis_security_events','aegis_ip_bans','aegis_user_risk_cache','aegis_ddos_logs')")));
console.log('registry:', JSON.stringify(await q("SELECT count(*)::int AS n FROM aegis_feature_registry").catch(e => ({ err: e.message }))));

console.log('== API ==');
const t4 = await token(1);
const t5 = await token(2);
console.log('check(u1):', JSON.stringify((await api('/api/aegis/check', { headers: { authorization: 'Bearer ' + t4 } })).json).slice(0, 200));
console.log('my-punish(u2):', JSON.stringify((await api('/api/aegis/my-punishments', { headers: { authorization: 'Bearer ' + t5 } })).json).slice(0, 200));
console.log('dashboard(admin):', JSON.stringify((await api('/api/admin/aegis/dashboard', { headers: { authorization: 'Bearer ' + t4 } })).json).slice(0, 250));
console.log('punish.create(admin):', JSON.stringify((await api('/api/admin/aegis/punishments', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + t4 }, body: JSON.stringify({ userId: 2, punishmentType: 'restrict', features: ['post', 'comment'], durationHours: 1, reason: 'smoke-test', notify: false }) })).json).slice(0, 250));
console.log('check(u2 after):', JSON.stringify((await api('/api/aegis/check', { headers: { authorization: 'Bearer ' + t5 } })).json).slice(0, 300));
await client.end();
