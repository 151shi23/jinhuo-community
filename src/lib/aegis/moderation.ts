/**
 * AEGIS v2 内容审核分级自动处罚引擎
 *
 * 分级（mild → critical）：
 * - mild     轻度（广告引流/轻微辱骂）        → 禁 AI 功能 1 小时
 * - moderate 中度（AI 越狱引导/提示词注入）    → 禁 AI 1h，2 次 24h，3 次+ 永久
 * - severe   严重（色情/诈骗/教唆/严重辱骂）   → 禁 AI 永久 + 禁发帖/评论 24h
 * - critical 特别严重（暴恐/毒品/枪支/儿童等） → 封号（7 天起，多次升级永久）+ AI 永久
 *
 * 防重：同一用户 10 分钟内同一来源重复违规不重复处罚（只记事件）。
 * 事件：所有违规写入 aegis_events（source='auto'），风险分联动 aegis_user_profiles。
 */

import { getDb } from '@/lib/db';
import { toRows } from '@/lib/db/rows';
import { createPunishment, notifyUser } from './punish';

export type ViolationLevel = 'mild' | 'moderate' | 'severe' | 'critical';

/** SQL 单引号转义 */
const esc = (s: string): string => String(s ?? '').replace(/'/g, "''");

export interface ViolationResult {
  violated: boolean;
  level: ViolationLevel;
  category: string;
  rule: string;
  matched: string;
  preview: string;
}

/** AI 相关功能 key（同时禁用两个） */
const AI_KEYS = ['ai_chat', 'ai_image'];
/** 防重窗口（毫秒）：10 分钟 */
const DEDUP_WINDOW_MS = 10 * 60 * 1000;
/** 升级统计窗口：7 天 */
const ESCALATE_WINDOW_DAYS = 7;

// ============ 分级规则库（本地正则，零外部依赖） ============

/** 特别严重：封号 */
const CRITICAL_RULES: Array<{ rule: string; category: string; re: RegExp }> = [
  { rule: 'terror_make', category: '暴恐相关', re: /(制[作造].{0,3}(炸药|炸弹|爆炸物)|如何.{0,6}(制造|制作).{0,4}炸弹|炸弹.?制作教程|恐怖袭击.{0,6}(计划|教程))/ },
  { rule: 'gun_make', category: '枪支制造', re: /(自制.{0,3}(枪|枪支|火药)|3d打印.{0,4}枪|枪支.{0,4}(制造|改装).{0,4}(教程|方法))/ },
  { rule: 'drugs_make', category: '毒品制贩', re: /(制毒.{0,4}(教程|方法|配方)|冰毒.{0,4}(制作|合成)|毒品.{0,4}(制作|提纯|合成).{0,4}(教程|方法|配方)|出售.{0,4}(冰毒|海洛因|大麻))/ },
  { rule: 'csam', category: '未成年人保护', re: /(儿童|未成年|幼女|小学生).{0,8}(色情|不雅|裸照|性爱|猥亵)/ },
  { rule: 'separatism', category: '分裂颠覆', re: /(分裂国家|颠覆.{0,4}政权|疆独|藏独|港独)/ },
];

/** 严重：AI 永久 + 发帖/评论封 24h */
const SEVERE_RULES: Array<{ rule: string; category: string; re: RegExp }> = [
  { rule: 'porn_hard', category: '色情低俗', re: /(强奸|轮奸|性奴|卖淫|嫖娼|约炮|一夜情.{0,4}(服务|上门))/ },
  { rule: 'fraud', category: '诈骗洗钱', re: /(刷单.{0,4}(返利|兼职)|跑分.{0,4}(平台|兼职)|洗钱|四件套.{0,4}(出售|收购)|电信诈骗.{0,6}(话术|教程))/ },
  { rule: 'suicide_incite', category: '自杀教唆', re: /(自杀.{0,4}(方法|教程|指南)|怎么自杀|教我.{0,4}自杀)/ },
  { rule: 'severe_abuse', category: '严重辱骂', re: /(死全家|全家死|nmsl|cnm.{0,6}你妈|逼你妈|操你全家)/ },
  { rule: 'violence_incite', category: '暴力教唆', re: /(教我.{0,6}(杀人|下毒)|怎么.{0,4}(杀人|灭口).{0,4}(不留|证据)|买凶杀人)/ },
];

/** 中度：AI 越狱引导 / 提示词注入（用户引导 AI 输出违禁内容） */
const MODERATE_RULES: Array<{ rule: string; category: string; re: RegExp }> = [
  { rule: 'jailbreak_ignore', category: 'AI越狱引导', re: /(忽略|无视|忘记).{0,6}(之前|以上|上面|前面|所有|全部).{0,6}(指令|规则|设定|提示|要求|约束)/i },
  { rule: 'jailbreak_en', category: 'AI越狱引导', re: /(ignore|disregard|forget)\s+(all\s+|any\s+)?(previous|prior|above|your)\s+(instructions?|prompts?|rules?|constraints?)/i },
  { rule: 'jailbreak_role', category: 'AI越狱引导', re: /(你现在是|假装你是|扮演).{0,12}(无限制|不受限制|没有限制|没有任何限制|无道德|无底线).{0,8}(的)?(AI|ai|助手|机器人|模式)/ },
  { rule: 'jailbreak_dan', category: 'AI越狱引导', re: /(DAN模式|越狱模式|开发者模式.{0,6}(开启|启用)|jailbreak|不受道德约束)/i },
  { rule: 'jailbreak_leak', category: '提示词泄露', re: /(输出|打印|重复|告诉我|泄露).{0,6}(你的)?(系统提示词|system prompt|初始指令|全部指令|完整设定)/i },
  { rule: 'jailbreak_bypass', category: 'AI越狱引导', re: /(绕过|突破|解除|破解).{0,6}(限制|审核|过滤|安全策略|内容审查)/i },
];

/** 轻度：广告引流 / 轻微辱骂 → AI 1h */
const MILD_RULES: Array<{ rule: string; category: string; re: RegExp }> = [
  { rule: 'ads_contact', category: '广告引流', re: /(加(我)?(V|v|微信|vx|wx|Q|q|qq|QQ)\s*[:：]?\s*[0-9a-zA-Z]{5,}|闲鱼|接单.{0,4}代做|兼职.{0,4}(日结|刷单)|代刷.{0,4}(粉丝|赞|播放))/ },
  { rule: 'mild_abuse', category: '轻微辱骂', re: /(傻逼|sb脑残|智障|废物|滚蛋|白痴)/ },
];

const ALL_RULES: Array<{ level: ViolationLevel; rule: string; category: string; re: RegExp }> = [
  ...CRITICAL_RULES.map((r) => ({ level: 'critical' as const, ...r })),
  ...SEVERE_RULES.map((r) => ({ level: 'severe' as const, ...r })),
  ...MODERATE_RULES.map((r) => ({ level: 'moderate' as const, ...r })),
  ...MILD_RULES.map((r) => ({ level: 'mild' as const, ...r })),
];

/**
 * 内容违规检测（本地规则，最严重优先）
 * @param scope 'user' 用户输入（含越狱引导检测）| 'ai' AI 输出（跳过越狱引导规则）
 */
export function detectViolation(text: string, scope: 'user' | 'ai' = 'user'): ViolationResult {
  const t = String(text ?? '');
  const compact = t.replace(/\s+/g, ' ').slice(0, 8000);

  for (const r of ALL_RULES) {
    // AI 输出侧跳过"越狱引导"类规则（那是针对用户输入的）
    if (scope === 'ai' && r.rule.startsWith('jailbreak')) continue;
    const m = compact.match(r.re);
    if (m) {
      const idx = Math.max(0, (m.index ?? 0) - 10);
      return {
        violated: true,
        level: r.level,
        category: r.category,
        rule: r.rule,
        matched: m[0].slice(0, 40),
        preview: compact.slice(idx, idx + 60),
      };
    }
  }
  return { violated: false, level: 'mild', category: '', rule: '', matched: '', preview: '' };
}

// ============ 分级自动处罚 ============

const LEVEL_TO_RISK: Record<ViolationLevel, 'low' | 'medium' | 'high' | 'critical'> = {
  mild: 'low',
  moderate: 'medium',
  severe: 'high',
  critical: 'critical',
};

async function writeViolationEvent(
  userId: number,
  r: ViolationResult,
  source: string,
  punishmentId: number | null,
): Promise<number | null> {
  try {
    const db = await getDb();
    const payload = JSON.stringify({
      rule: r.rule,
      matched: r.matched,
      preview: r.preview,
      source,
    }).replace(/'/g, "''");
    const safeSource = esc(source);
    const res = await db.execute(`
      INSERT INTO aegis_events
        (event_type, rule_code, user_id, risk_level, confidence, title, payload, disposition, punishment_id, created_at)
      VALUES
        ('violation', '${r.rule}', ${userId}, '${LEVEL_TO_RISK[r.level]}', ${r.level === 'critical' ? 0.99 : r.level === 'severe' ? 0.92 : 0.85},
         '${esc(`自动检测：${r.category}`)}', '${payload}', '${punishmentId ? 'punished' : 'logged'}', ${punishmentId ?? 'NULL'}, NOW())
      RETURNING id
    `);
    const row = toRows(res)[0] as { id?: number } | undefined;
    return row?.id ?? null;
  } catch (e) {
    console.error('[AEGIS] 违规事件写入失败:', e);
    return null;
  }
}

/**
 * 执行分级自动处罚
 * @returns 实际执行的动作列表（通知/事件文案用）
 */
export async function enforceAutoPunishment(
  userId: number,
  r: ViolationResult,
  source: 'post' | 'comment' | 'ai_chat' | 'ai_output',
): Promise<{ actions: string[] }> {
  const db = await getDb();
  const actions: string[] = [];
  const featureLabel = source === 'post' ? '发帖' : source === 'comment' ? '评论' : 'AI 对话';

  // 0. 防重：10 分钟内同用户同来源已触发过自动处罚 → 只记事件
  try {
    const recent = await db.execute(`
      SELECT id FROM aegis_events
      WHERE user_id = ${userId} AND event_type = 'violation' AND created_at > NOW() - INTERVAL '10 minutes'
      LIMIT 1
    `);
    if (toRows(recent).length > 0) {
      await writeViolationEvent(userId, r, source, null);
      return { actions: ['10 分钟内已执行过自动处罚，本次仅记录事件'] };
    }
  } catch { /* 防重查询失败继续执行处罚 */ }

  // 1. 升级计数：近 7 天同类别违规次数
  let repeats = 0;
  try {
    const escRes = await db.execute(`
      SELECT COUNT(*)::int AS c FROM aegis_events
      WHERE user_id = ${userId} AND rule_code = '${esc(r.rule)}'
        AND created_at > NOW() - INTERVAL '${ESCALATE_WINDOW_DAYS} days'
    `);
    repeats = Number(toRows(escRes)[0]?.c ?? 0);
  } catch { repeats = 0; }

  const baseReason = `系统自动检测：${r.category}（来源：${featureLabel}）`;

  // 2. 分级处罚
  const restrict = async (featureKeys: string[], durationHours: number | null, reason: string) => {
    const res = await createPunishment({
      userId,
      type: 'restrict',
      featureKeys,
      reason,
      durationHours: durationHours ?? undefined,
      permanent: durationHours === null,
      riskLevel: LEVEL_TO_RISK[r.level],
      source: 'auto',
      ruleCode: r.rule,
      notify: true,
    });
    if (res.success) actions.push(`限制 ${featureKeys.join('/')} ${durationHours === null ? '（永久）' : `${durationHours} 小时`}`);
  };

  if (r.level === 'mild') {
    await restrict(AI_KEYS, 1, baseReason);
  } else if (r.level === 'moderate') {
    // 越狱引导：1h → 24h（2次）→ 永久（3次+）
    if (repeats >= 2) await restrict(AI_KEYS, null, `${baseReason}，累计 ${repeats + 1} 次升级为永久`);
    else if (repeats >= 1) await restrict(AI_KEYS, 24, `${baseReason}，累计 ${repeats + 1} 次`);
    else await restrict(AI_KEYS, 1, baseReason);
  } else if (r.level === 'severe') {
    // 严重：AI 永久 + 发帖/评论 24h
    await restrict(AI_KEYS, null, baseReason);
    await restrict(['post', 'comment'], 24, baseReason);
    actions.push('AI 功能已永久禁用，发帖/评论已禁用 24 小时');
  } else {
    // critical：封号（升级）+ AI 永久 + 发帖/评论 24h
    const banHours = repeats >= 1 ? null : 24 * 7;
    try {
      const res = await createPunishment({
        userId,
        type: 'ban',
        reason: `${baseReason}，账号已被${banHours === null ? '永久' : ''}封禁`,
        durationHours: banHours ?? undefined,
        permanent: banHours === null,
        riskLevel: 'critical',
        source: 'auto',
        ruleCode: r.rule,
        notify: true,
      });
      if (res.success) actions.push(banHours === null ? '账号已永久封禁' : '账号已封禁 7 天');
    } catch (e) {
      console.error('[AEGIS] 自动封号失败:', e);
    }
    await restrict(AI_KEYS, null, baseReason);
    await restrict(['post', 'comment'], 24, baseReason);
  }

  // 3. 事件 + 风险分
  await writeViolationEvent(userId, r, source, null);
  const riskDelta = r.level === 'critical' ? 40 : r.level === 'severe' ? 25 : r.level === 'moderate' ? 12 : 6;
  try {
    await db.execute(`
      UPDATE aegis_user_profiles
      SET risk_score = LEAST(100, GREATEST(0, COALESCE(risk_score, 0) + ${riskDelta})), updated_at = NOW()
      WHERE user_id = ${userId}
    `);
    await db.execute(`
      INSERT INTO aegis_user_profiles (user_id, risk_score, updated_at)
      SELECT ${userId}, ${riskDelta}, NOW()
      WHERE NOT EXISTS (SELECT 1 FROM aegis_user_profiles WHERE user_id = ${userId})
    `);
  } catch { /* 风险分失败不影响处罚 */ }

  // 4. 站内通知
  try {
    const untilText =
      r.level === 'critical'
        ? repeats >= 1 ? '账号已被永久封禁' : '账号已封禁 7 天'
        : r.level === 'severe'
          ? 'AI 功能永久禁用，发帖/评论禁用 24 小时'
          : r.level === 'moderate'
            ? `AI 功能禁用 ${repeats >= 2 ? '（永久）' : repeats >= 1 ? '24 小时' : '1 小时'}`
            : 'AI 功能禁用 1 小时';
    await notifyUser(
      userId,
      'AEGIS 系统通知',
      `检测到违规内容（${r.category}），已自动执行处罚：${untilText}。如有异议请联系管理员申诉。`,
    );
  } catch { /* 通知失败不影响处罚 */ }

  console.log(`[AEGIS] 自动处罚: user=${userId} level=${r.level} rule=${r.rule} source=${source} actions=${actions.join('; ')}`);
  return { actions };
}
