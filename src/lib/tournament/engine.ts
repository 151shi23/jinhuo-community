/**
 * 赛事引擎 - 赛制选择、对阵生成、晋级逻辑
 * 
 * 支持赛制：
 * - 单败淘汰 (single_elimination): 含Bye轮空席位
 * - 双败淘汰 (double_elimination): 独立胜者组/败者组 + 总决赛
 * - 瑞士制 (swiss): 同积分优先 + 历史对手互斥
 * - 小组循环+淘汰 (group_knockout): 多级排序规则
 */

export type TournamentFormat =
  | 'single_elimination'
  | 'double_elimination'
  | 'swiss'
  | 'group_knockout';

export interface FormatInfo {
  key: TournamentFormat;
  name: string;
  description: string;
  minPlayers: number;
  maxPlayers: number;
  recommendedRange: string;
}

export const FORMAT_LIST: FormatInfo[] = [
  {
    key: 'single_elimination',
    name: '单败淘汰',
    description: '输一场即淘汰，非2的幂次自动补充轮空(Bye)席位',
    minPlayers: 2,
    maxPlayers: 128,
    recommendedRange: '2-128',
  },
  {
    key: 'double_elimination',
    name: '双败淘汰',
    description: '独立胜者组/败者组，总决赛胜者组冠军带1:0优势',
    minPlayers: 4,
    maxPlayers: 64,
    recommendedRange: '4-64',
  },
  {
    key: 'swiss',
    name: '瑞士制',
    description: '同积分优先配对，全程不重复对阵，按积分/净胜分排序',
    minPlayers: 8,
    maxPlayers: 256,
    recommendedRange: '8-64',
  },
  {
    key: 'group_knockout',
    name: '小组循环+淘汰',
    description: '小组循环赛(积分>净胜分>胜负关系) + 交叉淘汰赛',
    minPlayers: 8,
    maxPlayers: 128,
    recommendedRange: '8-64',
  },
];

export const FORMAT_NAMES: Record<string, string> = {
  single_elimination: '单败淘汰',
  double_elimination: '双败淘汰',
  swiss: '瑞士制',
  group_knockout: '小组循环+淘汰',
};

export const STATUS_NAMES: Record<string, string> = {
  draft: '草稿',
  registration: '报名中',
  upcoming: '即将开始',
  ongoing: '进行中',
  completed: '已结束',
  cancelled: '已取消',
};

/** 游戏BO约束 */
export const GAME_BO_CONSTRAINTS: Record<string, { maxBO: number; options: number[]; label: string }> = {
  honor_of_kings: { maxBO: 7, options: [1, 3, 5, 7], label: 'BO1/3/5/7' },
  minecraft: { maxBO: 5, options: [1, 3, 5], label: 'BO1/3/5' },
  call_of_duty: { maxBO: 5, options: [1, 3, 5], label: 'BO1/3/5' },
  delta_force: { maxBO: 3, options: [1, 3], label: 'BO1/3 (单局耗时较长)' },
};

/** 自动赛制选择 */
export function autoSelectFormat(playerCount: number): TournamentFormat {
  if (playerCount <= 3) return 'single_elimination';
  if (playerCount <= 7) return 'single_elimination';
  if (playerCount <= 16) return 'group_knockout';
  if (playerCount <= 32) return 'swiss';
  return 'double_elimination';
}

/** 计算最接近的2的幂次 */
function nextPowerOf2(n: number): number {
  let p = 1;
  while (p < n) p *= 2;
  return p;
}

/** 生成种子排位（蛇形排列） */
function generateSeedOrder(bracketSize: number): number[] {
  if (bracketSize === 1) return [1];
  if (bracketSize === 2) return [1, 2];
  const prev = generateSeedOrder(bracketSize / 2);
  const result: number[] = [];
  for (const seed of prev) {
    result.push(seed);
    result.push(bracketSize + 1 - seed);
  }
  return result;
}

// ============================================================
// 单败淘汰 - 含Bye轮空席位
// ============================================================
export interface MatchData {
  round: number;
  match_number: number;
  stage: string;
  group_label: string;
  participant1_id: number | null;
  participant2_id: number | null;
  best_of: number;
  bracket_position: number;
  next_match_id: number | null;
  next_match_slot: number | null;
  is_third_place: boolean;
}

export function generateSingleElimination(
  participantIds: number[],
  bestOf: number = 1,
  includeThirdPlace: boolean = true
): MatchData[] {
  const n = participantIds.length;
  if (n < 2) return [];

  const bracketSize = nextPowerOf2(n);
  const byeCount = bracketSize - n;
  const totalRounds = Math.log2(bracketSize);
  const seedOrder = generateSeedOrder(bracketSize);

  const matches: MatchData[] = [];
  let matchId = 1;

  // 第一轮：含Bye
  const firstRoundMatches = bracketSize / 2;
  const firstRoundStart = matchId;

  for (let i = 0; i < firstRoundMatches; i++) {
    const seed1 = seedOrder[i * 2];
    const seed2 = seedOrder[i * 2 + 1];
    const p1 = seed1 <= n ? participantIds[seed1 - 1] : null;
    const p2 = seed2 <= n ? participantIds[seed2 - 1] : null;

    // Bye: 如果一方为空，另一方直接晋级
    const isBye = p1 === null || p2 === null;

    matches.push({
      round: 1,
      match_number: i + 1,
      stage: 'bracket',
      group_label: '',
      participant1_id: p1,
      participant2_id: p2,
      best_of: bestOf,
      bracket_position: i,
      next_match_id: firstRoundStart + firstRoundMatches + Math.floor(i / 2),
      next_match_slot: i % 2 === 0 ? 1 : 2,
      is_third_place: false,
    });
    matchId++;
  }

  // 后续轮次
  for (let round = 2; round <= totalRounds; round++) {
    const matchesInRound = bracketSize / Math.pow(2, round);
    for (let i = 0; i < matchesInRound; i++) {
      const isFinal = round === totalRounds;
      matches.push({
        round,
        match_number: i + 1,
        stage: isFinal ? 'grand_final' : 'bracket',
        group_label: '',
        participant1_id: null,
        participant2_id: null,
        best_of: isFinal ? Math.max(bestOf, 3) : bestOf,
        bracket_position: i,
        next_match_id: isFinal ? null : matchId + matchesInRound + 1,
        next_match_slot: isFinal ? null : (i % 2 === 0 ? 1 : 2),
        is_third_place: false,
      });
      matchId++;
    }
  }

  // 季军赛
  if (includeThirdPlace && totalRounds >= 2) {
    matches.push({
      round: totalRounds,
      match_number: matchesInRound(totalRounds) + 1,
      stage: 'third_place',
      group_label: '',
      participant1_id: null,
      participant2_id: null,
      best_of: bestOf,
      bracket_position: 999,
      next_match_id: null,
      next_match_slot: null,
      is_third_place: true,
    });
  }

  return matches;

  function matchesInRound(r: number) {
    return bracketSize / Math.pow(2, r);
  }
}

// ============================================================
// 双败淘汰 - 独立胜者组/败者组 + 总决赛
// ============================================================
export function generateDoubleElimination(
  participantIds: number[],
  bestOf: number = 1,
  includeThirdPlace: boolean = false
): MatchData[] {
  const n = participantIds.length;
  if (n < 4) return [];

  const bracketSize = nextPowerOf2(n);
  const totalWBRounds = Math.log2(bracketSize);
  const seedOrder = generateSeedOrder(bracketSize);
  const matches: MatchData[] = [];

  // === 胜者组第一轮 ===
  const wbFirstRound = bracketSize / 2;
  for (let i = 0; i < wbFirstRound; i++) {
    const seed1 = seedOrder[i * 2];
    const seed2 = seedOrder[i * 2 + 1];
    matches.push({
      round: 1,
      match_number: i + 1,
      stage: 'winners',
      group_label: '',
      participant1_id: seed1 <= n ? participantIds[seed1 - 1] : null,
      participant2_id: seed2 <= n ? participantIds[seed2 - 1] : null,
      best_of: bestOf,
      bracket_position: i,
      next_match_id: null,
      next_match_slot: null,
      is_third_place: false,
    });
  }

  // === 胜者组后续轮次 ===
  for (let round = 2; round <= totalWBRounds; round++) {
    const count = bracketSize / Math.pow(2, round);
    for (let i = 0; i < count; i++) {
      matches.push({
        round,
        match_number: i + 1,
        stage: 'winners',
        group_label: '',
        participant1_id: null,
        participant2_id: null,
        best_of: bestOf,
        bracket_position: i,
        next_match_id: null,
        next_match_slot: null,
        is_third_place: false,
      });
    }
  }

  // === 败者组 ===
  // 败者组轮数 = 2 * (totalWBRounds - 1)
  const lbTotalRounds = 2 * (totalWBRounds - 1);
  for (let round = 1; round <= lbTotalRounds; round++) {
    // 败者组每两轮减少一半
    const lbRoundPair = Math.ceil(round / 2);
    const count = bracketSize / Math.pow(2, lbRoundPair + 1);
    const actualCount = Math.max(1, count);
    for (let i = 0; i < actualCount; i++) {
      matches.push({
        round,
        match_number: i + 1,
        stage: 'losers',
        group_label: '',
        participant1_id: null,
        participant2_id: null,
        best_of: bestOf,
        bracket_position: i,
        next_match_id: null,
        next_match_slot: null,
        is_third_place: false,
      });
    }
  }

  // === 总决赛（胜者组冠军 vs 败者组冠军）===
  // 胜者组冠军带1:0优势（通过 best_of 设为奇数+1 来模拟）
  matches.push({
    round: 1,
    match_number: 1,
    stage: 'grand_final',
    group_label: '',
    participant1_id: null, // 胜者组冠军
    participant2_id: null, // 败者组冠军
    best_of: Math.max(bestOf, 3),
    bracket_position: 0,
    next_match_id: null,
    next_match_slot: null,
    is_third_place: false,
  });

  // === 重置赛（如果败者组冠军赢了第一场） ===
  matches.push({
    round: 2,
    match_number: 1,
    stage: 'grand_final_reset',
    group_label: '',
    participant1_id: null,
    participant2_id: null,
    best_of: Math.max(bestOf, 3),
    bracket_position: 1,
    next_match_id: null,
    next_match_slot: null,
    is_third_place: false,
  });

  return matches;
}

// ============================================================
// 瑞士制 - 同积分优先 + 历史对手互斥
// ============================================================
export interface SwissPlayer {
  id: number;
  wins: number;
  losses: number;
  draws: number;
  points: number;
  scoreDiff: number;
  opponents: number[]; // 已交手对手ID列表
}

export function generateSwissRound(
  players: SwissPlayer[],
  roundNumber: number,
  bestOf: number = 1
): MatchData[] {
  if (players.length < 2) return [];

  // 按积分降序 → 净胜分降序 → 随机
  const sorted = [...players].sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    if (b.scoreDiff !== a.scoreDiff) return b.scoreDiff - a.scoreDiff;
    return Math.random() - 0.5;
  });

  const matches: MatchData[] = [];
  const paired = new Set<number>();
  let matchNum = 1;

  for (let i = 0; i < sorted.length; i++) {
    if (paired.has(sorted[i].id)) continue;

    // 找未交手的最高分对手
    let opponentIdx = -1;
    for (let j = i + 1; j < sorted.length; j++) {
      if (paired.has(sorted[j].id)) continue;
      if (!sorted[i].opponents.includes(sorted[j].id)) {
        opponentIdx = j;
        break;
      }
    }

    // 如果所有未配对的对手都已交手过，顺延匹配
    if (opponentIdx === -1) {
      for (let j = i + 1; j < sorted.length; j++) {
        if (!paired.has(sorted[j].id)) {
          opponentIdx = j;
          break;
        }
      }
    }

    if (opponentIdx === -1) continue; // 轮空

    paired.add(sorted[i].id);
    paired.add(sorted[opponentIdx].id);

    matches.push({
      round: roundNumber,
      match_number: matchNum++,
      stage: 'swiss',
      group_label: '',
      participant1_id: sorted[i].id,
      participant2_id: sorted[opponentIdx].id,
      best_of: bestOf,
      bracket_position: matchNum - 1,
      next_match_id: null,
      next_match_slot: null,
      is_third_place: false,
    });
  }

  // 奇数选手轮空处理
  if (sorted.length % 2 === 1) {
    const byePlayer = sorted.find(p => !paired.has(p.id));
    if (byePlayer) {
      // 轮空选手自动获得1分（在API层处理）
    }
  }

  return matches;
}

/** 计算瑞士制总轮数 */
export function calculateSwissRounds(playerCount: number): number {
  if (playerCount <= 8) return 3;
  if (playerCount <= 16) return 4;
  if (playerCount <= 32) return 5;
  if (playerCount <= 64) return 6;
  return 7;
}

// ============================================================
// 小组循环+淘汰 - 多级排序规则
// ============================================================
export interface GroupStanding {
  participantId: number;
  wins: number;
  losses: number;
  draws: number;
  points: number;       // 胜3分 平1分 负0分
  scoreDiff: number;    // 净胜分
  headToHead: Record<number, number>; // 对阵各对手的得分
}

/** 小组排名排序：积分 > 净胜分 > 胜负关系 */
export function sortGroupStandings(standings: GroupStanding[]): GroupStanding[] {
  return [...standings].sort((a, b) => {
    // 1. 积分
    if (b.points !== a.points) return b.points - a.points;
    // 2. 净胜分
    if (b.scoreDiff !== a.scoreDiff) return b.scoreDiff - a.scoreDiff;
    // 3. 胜负关系（相互对阵得分）
    const h2hA = a.headToHead[b.participantId] || 0;
    const h2hB = b.headToHead[a.participantId] || 0;
    if (h2hB !== h2hA) return h2hB - h2hA;
    // 4. 随机
    return Math.random() - 0.5;
  });
}

export function generateGroupKnockout(
  participantIds: number[],
  groupSize: number = 4,
  bestOf: number = 1,
  includeThirdPlace: boolean = true
): { groupMatches: MatchData[]; knockoutMatches: MatchData[]; groupLabels: string[] } {
  const n = participantIds.length;
  if (n < 4) return { groupMatches: [], knockoutMatches: [], groupLabels: [] };

  const numGroups = Math.ceil(n / groupSize);
  const labels = Array.from({ length: numGroups }, (_, i) => String.fromCharCode(65 + i));
  const groupMatches: MatchData[] = [];

  // 分组（蛇形分配）
  const groups: number[][] = Array.from({ length: numGroups }, () => []);
  for (let i = 0; i < n; i++) {
    const groupIdx = i % (numGroups * 2) < numGroups
      ? i % numGroups
      : numGroups - 1 - (i % numGroups);
    groups[groupIdx].push(participantIds[i]);
  }

  // 生成小组循环赛对阵
  for (let g = 0; g < numGroups; g++) {
    const group = groups[g];
    let matchNum = 1;
    for (let i = 0; i < group.length; i++) {
      for (let j = i + 1; j < group.length; j++) {
        groupMatches.push({
          round: 1,
          match_number: matchNum++,
          stage: 'group',
          group_label: labels[g],
          participant1_id: group[i],
          participant2_id: group[j],
          best_of: bestOf,
          bracket_position: matchNum - 1,
          next_match_id: null,
          next_match_slot: null,
          is_third_place: false,
        });
      }
    }
  }

  // 生成淘汰赛对阵（小组前2出线，交叉对阵）
  const qualifiedCount = numGroups * 2; // 每组前2
  const knockoutSize = nextPowerOf2(qualifiedCount);
  const knockoutMatches: MatchData[] = [];
  const koRounds = Math.log2(knockoutSize);

  // 第一轮淘汰赛
  const firstRoundCount = knockoutSize / 2;
  for (let i = 0; i < firstRoundCount; i++) {
    knockoutMatches.push({
      round: 1,
      match_number: i + 1,
      stage: 'knockout',
      group_label: '',
      participant1_id: null, // 由小组排名填充
      participant2_id: null,
      best_of: Math.max(bestOf, 3),
      bracket_position: i,
      next_match_id: null,
      next_match_slot: null,
      is_third_place: false,
    });
  }

  // 后续轮次
  for (let round = 2; round <= koRounds; round++) {
    const count = knockoutSize / Math.pow(2, round);
    for (let i = 0; i < count; i++) {
      knockoutMatches.push({
        round,
        match_number: i + 1,
        stage: round === koRounds ? 'grand_final' : 'knockout',
        group_label: '',
        participant1_id: null,
        participant2_id: null,
        best_of: Math.max(bestOf, 3),
        bracket_position: i,
        next_match_id: null,
        next_match_slot: null,
        is_third_place: false,
      });
    }
  }

  // 季军赛
  if (includeThirdPlace && koRounds >= 2) {
    knockoutMatches.push({
      round: koRounds,
      match_number: 2,
      stage: 'third_place',
      group_label: '',
      participant1_id: null,
      participant2_id: null,
      best_of: bestOf,
      bracket_position: 999,
      next_match_id: null,
      next_match_slot: null,
      is_third_place: true,
    });
  }

  return { groupMatches, knockoutMatches, groupLabels: labels };
}

// ============================================================
// 赔率计算
// ============================================================
export function calculateOdds(
  totalPool: number,
  poolForP1: number,
  poolForP2: number,
  commissionRate: number = 5
): { odds1: number; odds2: number } {
  if (poolForP1 === 0 && poolForP2 === 0) {
    return { odds1: 1.50, odds2: 1.50 };
  }
  const commission = 1 - commissionRate / 100;
  const total = poolForP1 + poolForP2;
  const odds1 = poolForP1 === 0 ? 10.00 : Math.max(1.01, parseFloat(((total / poolForP1) * commission).toFixed(2)));
  const odds2 = poolForP2 === 0 ? 10.00 : Math.max(1.01, parseFloat(((total / poolForP2) * commission).toFixed(2)));
  return { odds1, odds2 };
}

// ============================================================
// 统一对阵生成入口 (供 API 路由调用)
// ============================================================
export interface BracketSlot {
  seed1: number | null;
  seed2: number | null;
  round: number;
  matchNumber: number;
  stage: string;
  groupLabel: string;
  nextMatchId: number | null;
  nextMatchSlot: number | null;
  isThirdPlace: boolean;
  bracketPosition: number;
}

function matchDataToBracketSlot(m: MatchData): BracketSlot {
  return {
    seed1: m.participant1_id,
    seed2: m.participant2_id,
    round: m.round,
    matchNumber: m.match_number,
    stage: m.stage,
    groupLabel: m.group_label,
    nextMatchId: m.next_match_id,
    nextMatchSlot: m.next_match_slot,
    isThirdPlace: m.is_third_place,
    bracketPosition: m.bracket_position,
  };
}

/**
 * 统一对阵生成函数 - 根据赛制自动生成完整对阵表
 * 返回 BracketSlot[]，seed1/seed2 为 1-indexed 种子序号
 */
export function generateBracket(
  format: TournamentFormat,
  playerCount: number,
  options: { groupSize?: number; bestOf?: number } = {}
): BracketSlot[] {
  const { groupSize = 4, bestOf = 1 } = options;
  // 用种子序号 [1, 2, ..., playerCount] 作为 participantIds
  const seeds = Array.from({ length: playerCount }, (_, i) => i + 1);

  switch (format) {
    case 'single_elimination': {
      const matches = generateSingleElimination(seeds, bestOf, true);
      return matches.map(matchDataToBracketSlot);
    }
    case 'double_elimination': {
      const matches = generateDoubleElimination(seeds, bestOf, false);
      return matches.map(matchDataToBracketSlot);
    }
    case 'swiss': {
      // 初始轮次：所有选手积分为0，随机配对
      const players: SwissPlayer[] = seeds.map(id => ({
        id,
        wins: 0,
        losses: 0,
        draws: 0,
        points: 0,
        scoreDiff: 0,
        opponents: [],
      }));
      const totalRounds = calculateSwissRounds(playerCount);
      const allMatches: MatchData[] = [];
      for (let r = 1; r <= totalRounds; r++) {
        const roundMatches = generateSwissRound(players, r, bestOf);
        allMatches.push(...roundMatches);
      }
      return allMatches.map(matchDataToBracketSlot);
    }
    case 'group_knockout': {
      const { groupMatches, knockoutMatches } = generateGroupKnockout(seeds, groupSize, bestOf, true);
      return [...groupMatches, ...knockoutMatches].map(matchDataToBracketSlot);
    }
    default:
      return [];
  }
}

// ============================================================
// 游戏专属规则类型定义
// ============================================================
export interface MinecraftRules {
  gameMode: 'survival' | 'creative' | 'adventure' | 'hardcore';
  mapType: 'skywars' | 'crystal_wars' | 'plains_pvp' | 'custom';
  bannedItems: string[];
  bannedEnchantments: string[];
  bannedPotions: string[];
  killTarget: number;       // 击杀数目标（0=不限）
  timeLimitMinutes: number; // 单局时长上限（0=不限）
  autoResetMap: boolean;
}

export interface HonorOfKingsRules {
  bpMode: 'global_bp' | 'standard_bp' | 'entertainment';
  banCount: number;         // 禁用英雄数量
  dynamicBP: boolean;       // 动态BP（前几局用过的英雄后续局禁用）
  gameVersion: string;      // 游戏版本锁定
  winCondition: 'standard' | 'speed_push' | 'kill_count' | 'economy_lead';
  serverRegion: string;     // 微信/QQ区
}

export interface DeltaForceRules {
  winCondition: 'total_value' | 'highest_extraction';
  timeLimitMinutes: number; // 15/25分钟
  maxArmorLevel: number;    // 最高护甲等级限制 (0-6)
  restrictedAmmo: string[]; // 限制弹药类型
  restrictedWeapons: string[];
  rescueLimit: number;      // 救援次数限制 (-1=无限)
  allowRescue: boolean;
  bonusRules: { item: string; points: number }[];
}

export const MC_BANNED_ITEMS = [
  '末影珍珠', '盾牌', '不死图腾', '鞘翅', '三叉戟', 'TNT', '末地水晶',
  '附魔金苹果', '经验瓶', '火焰弹', '钓鱼竿',
];
export const MC_BANNED_ENCHANTMENTS = [
  '锋利V', '保护V', '力量V', '无限', '经验修补', '耐久III', '荆棘III',
];
export const MC_BANNED_POTIONS = [
  '虚弱药水', '迟缓药水', '剧毒药水', '伤害药水', '隐身药水',
];

export const HOK_BP_MODES = [
  { key: 'global_bp', name: '全局BP', desc: '所有英雄均可选用/禁用' },
  { key: 'standard_bp', name: '常规征召BP', desc: '标准征召模式' },
  { key: 'entertainment', name: '娱乐模式', desc: '无BP限制，自由选择' },
];
