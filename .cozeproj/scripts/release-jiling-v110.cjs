/* 寂零快跑 v1.1.1 发布：S3 上传 + games 指针更新 + game_versions 版本记录
 * v1.1.1 变更：
 *  1. 资源瘦身 42MB→9.3MB（png 量化压缩 + BGM 48k 单声道），根治移动网「资源加载中」久等
 *  2. 加载屏进度条（百分比+条形），加载失败文案保留
 *  3. resize 逻辑宽上限 2560→720：横屏/平板按钮不再缩成米粒、热区可用
 *  4. 主菜单点空白不再误触开局（原 startEndless 误触率高）
 *  5. 社区模组码屏新增「＋ 上传作品」显眼入口（引导到创造中心发布）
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
  const FILE = '/tmp/jiling-run-v111.zip';
  const buf = fs.readFileSync(FILE);
  const r = await storage.uploadFile({
    fileContent: buf,
    fileName: `games/packages/jiling-run-${Date.now()}_v111.zip`,
    contentType: 'application/zip',
  });
  const fileKey = typeof r === 'string' ? r : r && (r.fileKey || r.key || r.file_key);
  if (!fileKey) throw new Error('uploadFile 未返回 fileKey: ' + JSON.stringify(r).slice(0, 200));
  console.log('S3 fileKey:', fileKey, '| size:', buf.length);

  const db = await getDb();
  await db.execute(`UPDATE games SET file_key = ${sqlStr(fileKey)}, file_size = ${sqlNum(buf.length)}, version = 'v1.1.1' WHERE slug = 'jiling-run'`);
  await db.execute(`INSERT INTO game_versions (game_id, version, file_key, file_size, status, created_at) SELECT id, 'v1.1.1', ${sqlStr(fileKey)}, ${sqlNum(buf.length)}, 'live', NOW() FROM games WHERE slug = 'jiling-run'`);
  const check = await db.execute(`SELECT id, slug, version, file_size FROM games WHERE slug = 'jiling-run'`);
  console.log('DB:', JSON.stringify(check.rows[0]));
}
main().then(() => process.exit(0)).catch((e) => { console.error('FATAL', e.message); process.exit(1); });
