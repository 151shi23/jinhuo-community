/**
 * 等级系统配置
 * 基于经验值升级，多种活动可获得经验
 * 
 * 经验获取方式:
 * - 每日签到: +5 经验
 * - 每日访问: +3 经验
 * - 发布帖子: +10 经验 (每日上限 30)
 * - 发表评论: +5 经验 (每日上限 25)
 * - 获得点赞: +2 经验 (每日上限 20)
 * - 连续签到奖励: 连续7天 +10, 连续30天 +50
 * 
 * 公平性保障:
 * - 每日经验获取有上限，防止刷经验
 * - 不同活动经验独立计算上限
 */

export interface LevelInfo {
  level: number;
  name: string;
  icon: string;
  color: string;
  bgColor: string;
  borderColor: string;
  description: string;
  minExperience: number;
  maxExperience: number;
  estimatedDays: string;
  perks: string[];
}

// 等级配置 - 基于经验值
// 更平滑的升级曲线，更多等级层次
export const LEVEL_CONFIG: Record<number, LevelInfo> = {
  1: {
    level: 1,
    name: '新手村民',
    icon: '🌱',
    color: 'text-gray-600',
    bgColor: 'bg-gradient-to-r from-gray-100 to-gray-200',
    borderColor: 'border-gray-400',
    description: '刚刚加入社区的新成员',
    minExperience: 0,
    maxExperience: 49,
    estimatedDays: '1-5天',
    perks: ['基础发帖权限', '每日签到奖励'],
  },
  2: {
    level: 2,
    name: '见习冒险者',
    icon: '🌿',
    color: 'text-green-600',
    bgColor: 'bg-gradient-to-r from-green-100 to-emerald-200',
    borderColor: 'border-green-400',
    description: '开始探索社区的各个角落',
    minExperience: 50,
    maxExperience: 149,
    estimatedDays: '5-15天',
    perks: ['解锁评论功能', '可参与投票'],
  },
  3: {
    level: 3,
    name: '熟练工匠',
    icon: '⚒️',
    color: 'text-amber-600',
    bgColor: 'bg-gradient-to-r from-amber-100 to-yellow-200',
    borderColor: 'border-amber-400',
    description: '积极参与社区建设的活跃用户',
    minExperience: 150,
    maxExperience: 349,
    estimatedDays: '15-35天',
    perks: ['解锁图片上传', '可创建频道'],
  },
  4: {
    level: 4,
    name: '资深探险家',
    icon: '🗺️',
    color: 'text-blue-600',
    bgColor: 'bg-gradient-to-r from-blue-100 to-sky-200',
    borderColor: 'border-blue-400',
    description: '深受社区认可的资深成员',
    minExperience: 350,
    maxExperience: 699,
    estimatedDays: '35-70天',
    perks: ['解锁视频上传', '专属头像框'],
  },
  5: {
    level: 5,
    name: '社区长老',
    icon: '🏛️',
    color: 'text-purple-600',
    bgColor: 'bg-gradient-to-r from-purple-100 to-violet-200',
    borderColor: 'border-purple-400',
    description: '社区的资深守护者',
    minExperience: 700,
    maxExperience: 1199,
    estimatedDays: '70-120天',
    perks: ['专属称号', '优先审核'],
  },
  6: {
    level: 6,
    name: '传奇大师',
    icon: '⭐',
    color: 'text-orange-600',
    bgColor: 'bg-gradient-to-r from-orange-100 to-amber-200',
    borderColor: 'border-orange-400',
    description: '社区的顶尖人物，影响力巨大',
    minExperience: 1200,
    maxExperience: 1999,
    estimatedDays: '120-200天',
    perks: ['专属徽章', '自定义头衔'],
  },
  7: {
    level: 7,
    name: '神话缔造者',
    icon: '👑',
    color: 'text-red-600',
    bgColor: 'bg-gradient-to-r from-red-100 to-rose-200',
    borderColor: 'border-red-400',
    description: '社区的传奇存在，无可替代',
    minExperience: 2000,
    maxExperience: 3499,
    estimatedDays: '200-350天',
    perks: ['专属动画效果', '社区名人堂'],
  },
  8: {
    level: 8,
    name: '永恒之星',
    icon: '💎',
    color: 'text-cyan-600',
    bgColor: 'bg-gradient-to-r from-cyan-100 to-teal-200',
    borderColor: 'border-cyan-400',
    description: '社区的永恒象征，至高无上',
    minExperience: 3500,
    maxExperience: Infinity,
    estimatedDays: '350天+',
    perks: ['所有特权', '永久荣誉'],
  },
};

// 每日经验上限配置
export const DAILY_EXP_LIMITS = {
  signIn: 5,           // 签到经验
  dailyVisit: 3,       // 每日访问经验
  postCreate: 30,      // 发帖经验上限 (每帖10经验，最多3帖)
  commentCreate: 25,   // 评论经验上限 (每评5经验，最多5评)
  likeReceived: 20,    // 获赞经验上限 (每赞2经验，最多10赞)
  streakBonus7: 10,    // 连续7天签到奖励
  streakBonus30: 50,   // 连续30天签到奖励
};

// 单次活动经验值
export const ACTIVITY_EXP = {
  signIn: 5,           // 签到
  dailyVisit: 3,       // 每日访问
  postCreate: 10,      // 发布帖子
  commentCreate: 5,    // 发表评论
  likeReceived: 2,     // 获得点赞
};

/**
 * 根据经验值计算等级
 * @param experience 经验值
 * @returns 等级信息
 */
export function getLevelByExperience(experience: number): LevelInfo {
  const safeExperience = Math.max(0, experience || 0);

  for (let level = 8; level >= 1; level--) {
    const config = LEVEL_CONFIG[level];
    if (safeExperience >= config.minExperience) {
      return config;
    }
  }

  return LEVEL_CONFIG[1];
}

/**
 * 获取等级进度百分比
 * @param experience 经验值
 * @returns 当前等级进度百分比 (0-100)
 */
export function getLevelProgress(experience: number): number {
  const level = getLevelByExperience(experience);
  const safeExperience = Math.max(0, experience || 0);

  if (level.level === 8) {
    return 100; // 最高等级
  }

  const range = level.maxExperience - level.minExperience;
  const progress = safeExperience - level.minExperience;

  return Math.min(100, Math.max(0, (progress / range) * 100));
}

/**
 * 获取升级所需经验值
 * @param experience 当前经验值
 * @returns 升级所需经验值，如果已满级返回 0
 */
export function getExperienceToNextLevel(experience: number): number {
  const level = getLevelByExperience(experience);
  const safeExperience = Math.max(0, experience || 0);

  if (level.level === 8) {
    return 0; // 已满级
  }

  return level.maxExperience - safeExperience;
}

/**
 * 获取下一级信息
 * @param experience 当前经验值
 * @returns 下一级信息，如果已满级返回 null
 */
export function getNextLevel(experience: number): LevelInfo | null {
  const currentLevel = getLevelByExperience(experience);
  if (currentLevel.level >= 8) {
    return null;
  }
  return LEVEL_CONFIG[currentLevel.level + 1];
}

/**
 * 计算连续签到奖励
 * @param streakDays 连续签到天数
 * @returns 奖励经验值
 */
export function getStreakBonus(streakDays: number): number {
  if (streakDays >= 30 && streakDays % 30 === 0) {
    return DAILY_EXP_LIMITS.streakBonus30;
  }
  if (streakDays >= 7 && streakDays % 7 === 0) {
    return DAILY_EXP_LIMITS.streakBonus7;
  }
  return 0;
}

/**
 * 获取等级名称（用于显示）
 * @param level 等级数字
 * @returns 等级名称
 */
export function getLevelName(level: number): string {
  return LEVEL_CONFIG[level]?.name || '未知等级';
}

/**
 * 获取等级图标
 * @param level 等级数字
 * @returns 等级图标
 */
export function getLevelIcon(level: number): string {
  return LEVEL_CONFIG[level]?.icon || '❓';
}
