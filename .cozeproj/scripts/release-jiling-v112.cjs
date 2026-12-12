/* 寂零快跑 v1.1.2 发布：补齐 6 套皮肤（candy/forest/ocean/lava/shadow/gold）×4 帧 24 张真实贴图
 * v1.1.1 变更：资源瘦身9.3MB / 加载进度条 / resize clamp 720 / 去 menu 空白开局 / 社区上传按钮
 * v1.1.2 变更：修复 24 个皮肤贴图请求 ERR_BLOCKED_BY_ORB（原依赖染色回落，no-cors 沙箱下 ORB 拦截表现为「缺贴图」）——补齐真实素材，换肤真实变色
 */
const { getDb, S3Storage } = require('coze-coding-dev-sdk');
const fs = require('fs');
const storage = new S3Storage({
  endpointUrl: process.env.COZE_BUCKET_ENDPOINT_URL,
  accessKey: '',
  secretKey: '',
  bucketName: process.env.COZE_BUCKET_NAME,
  region: 'cn-beijing',
});
const sqlStr = (s) => "'" + String(s).replace(/'/g, "''") + "'";
const sqlNum = (n) => { const v = Number(n); if (!Number.isFinite(v)) throw new Error('bad number'); return String(Math.floor(v)); };
async function main() {
  const FILE = '/tmp/jiling-run-v112.zip';
  const buf = fs.readFileSync(FILE);
  const r = await storage.uploadFile({ fileContent: buf, fileName: `games/packages/jiling-run-${Date.now()}_v112.zip`, contentType: 'application/zip' });
  const fileKey = typeof r === 'string' ? r : r && (r.fileKey || r.key || r.file_key);
  if (!fileKey) throw new Error('uploadFile 未返回 fileKey: ' + JSON.stringify(r).slice(0, 200));
  console.log('S3 fileKey:', fileKey, '| size:', buf.length);
  const db = await getDb();
  await db.execute(`UPDATE games SET file_key = ${sqlStr(fileKey)}, file_size = ${sqlNum(buf.length)}, version = 'v1.1.2' WHERE slug = 'jiling-run'`);
  await db.execute(`UPDATE game_versions SET status='archived' WHERE game_id = (SELECT id FROM games WHERE slug='jiling-run') AND status='live'`);
  await db.execute(`INSERT INTO game_versions (game_id, version, file_key, file_size, status, created_at) SELECT id, 'v1.1.2', ${sqlStr(fileKey)}, ${sqlNum(buf.length)}, 'live', NOW() FROM games WHERE slug = 'jiling-run'`);
  const check = await db.execute(`SELECT id, slug, version, file_size FROM games WHERE slug = 'jiling-run'`);
  const live = await db.execute(`SELECT version, file_key, status FROM game_versions WHERE game_id = (SELECT id FROM games WHERE slug='jiling-run') AND status='live'`);
  console.log('DB games:', JSON.stringify(check.rows[0]));
  console.log('DB game_versions live:', JSON.stringify(live.rows[0]));
}
main().then(() => process.exit(0)).catch((e) => { console.error('FATAL', e.message); process.exit(1); });