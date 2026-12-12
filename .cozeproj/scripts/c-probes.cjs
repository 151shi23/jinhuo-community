/* C1 + C3 探针脚本：
 * C1：创建 AEGIS 限制处罚（game_play, 1h）→ e2e 实测 play/scores 403 后再撤销
 *     用法：node c-probes.cjs punish  /  node c-probes.cjs revoke
 * C3：哨兵游戏 #3 探针扩容（单引号 + emoji 标题 + 2000 字描述）
 *     用法：node c-probes.cjs sentinel
 */
const { getDb } = require('coze-coding-dev-sdk');

async function main() {
  const cmd = process.argv[2] || '';
  const db = await getDb();

  if (cmd === 'sentinel') {
    // C3：单引号 + emoji 标题（60 字内）+ 2000 字描述
    const longDesc = ('烬火探针：验证长文本渲染与转义。' + '杀毒工程师测试字段<script>alert("x")</script>&amp;\'单引号\'「中文括号」'.repeat(1) + 'A'.repeat(1800) + '🧪🎮🛡️ 结束标记').slice(0, 2000);
    const name = `异次元'quoted🎮 <img src=x onerror=window.__xss=1>`;
    await db.execute(`UPDATE games SET name = '${name.replace(/'/g, "''")}' WHERE id = 3`);
    await db.execute(`UPDATE games SET description = '${longDesc.replace(/'/g, "''")}' WHERE id = 3`);
    const r = await db.execute(`SELECT id, name, length(description) AS desc_len FROM games WHERE id = 3`);
    console.log('SENTINEL:', JSON.stringify(r.rows[0]));
    process.exit(0);
  }

  if (cmd === 'punish' || cmd === 'revoke') {
    // C1：对测试账号 #37 施加/解除 game_play 限制
    const userId = 37;
    if (cmd === 'punish') {
      const ins = await db.execute(`
        INSERT INTO aegis_punishments (user_id, punishment_type, feature_key, reason, source, risk_level, started_at, expires_at, status)
        VALUES (${userId}, 'restrict', 'game_play', 'e2e 探针：游戏功能限制测试（C1）', 'manual', 'low', NOW(), NOW() + INTERVAL '60 minutes', 'active')
        RETURNING id
      `);
      const id = ins.rows[0].id;
      console.log('PUNISHED id=' + id);
      process.exit(0);
    } else {
      await db.execute(`UPDATE aegis_punishments SET status = 'revoked', revoked_at = NOW() WHERE user_id = ${userId} AND reason LIKE 'e2e 探针%' AND status = 'active'`);
      console.log('REVOKED');
      process.exit(0);
    }
  }

  console.error('用法: punish | revoke | sentinel');
  process.exit(1);
}

main().catch((e) => { console.error('FAIL:', String(e).slice(0, 400)); process.exit(1); });
