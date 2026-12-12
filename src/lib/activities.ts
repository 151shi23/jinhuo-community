import { getNewYearThemeConfig } from './newyear-theme';

// 活动类型定义
export interface Activity {
  id: string;
  name: string;
  description: string;
  icon: string;
  type: 'parent' | 'child';
  parentId?: string;
  themeRequired?: 'newyear' | null; // 需要特定主题才显示
  startDate?: string;
  endDate?: string;
  status: 'upcoming' | 'active' | 'ended';
  action?: {
    type: 'modal' | 'navigate' | 'external';
    value?: string;
    modalComponent?: string;
  };
  order: number; // 排序
}

// 所有活动配置
const ACTIVITIES: Activity[] = [
  {
    id: 'permanent',
    name: '常驻活动',
    description: '精彩活动，常驻上线',
    icon: '🎯',
    type: 'parent',
    status: 'active',
    order: 1,
  },
  {
    id: 'invite-reward',
    name: '邀请新人领好礼',
    description: '邀请好友加入，双方抽奖次数+1，更有里程碑奖励等你拿！',
    icon: '🎁',
    type: 'child',
    parentId: 'permanent',
    status: 'active',
    startDate: '2026-02-03T00:00:00+08:00', // 2月3日开启
    action: {
      type: 'navigate',
      value: '/invite-activity',
    },
    order: 1,
  },
  {
    id: 'fire-coin-packets',
    name: '瓜分万把🔥币',
    description: '点击开福袋随机获得🔥币碎片，1000碎片可兑换2🔥币！',
    icon: '🔥',
    type: 'child',
    parentId: 'permanent',
    status: 'active',
    startDate: '2026-02-03T00:00:00+08:00', // 2月3日开启
    action: {
      type: 'navigate',
      value: '/fire-coin-packets',
    },
    order: 2,
  },
  {
    id: 'fortune-cards',
    name: '集福卡领好礼',
    description: '收集17种福卡，集齐组合兑换丰厚奖励！',
    icon: '🧧',
    type: 'child',
    parentId: 'permanent',
    status: 'active',
    action: {
      type: 'navigate',
      value: '/fortune-cards',
    },
    order: 3,
  },
  {
    id: 'spring-festival',
    name: '春节限时',
    description: '辞旧迎新，共度佳节',
    icon: '🎆',
    type: 'parent',
    status: 'active',
    order: 2,
  },
  {
    id: 'spring-festival-live',
    name: '春晚直播',
    description: '观看2026B站春晚直播',
    icon: '📺',
    type: 'child',
    parentId: 'spring-festival',
    themeRequired: 'newyear',
    status: 'active',
    action: {
      type: 'modal',
      modalComponent: 'SpringFestivalLiveModal',
    },
    order: 1,
  },
  {
    id: 'new-year-flip',
    name: '新春翻牌',
    description: '花费🔥币翻牌赢好礼',
    icon: '🎴',
    type: 'child',
    parentId: 'spring-festival',
    themeRequired: 'newyear',
    status: 'active',
    action: {
      type: 'navigate',
      value: '/new-year-flip',
    },
    order: 2,
  },
  {
    id: 'newyear-icon-claim',
    name: '新春图标领取',
    description: '2月16日晚20点登录即可领取新春图标按钮永久使用权！',
    icon: '🏮',
    type: 'child',
    parentId: 'spring-festival',
    themeRequired: 'newyear',
    status: 'active',
    startDate: '2025-02-16T20:00:00+08:00',
    action: {
      type: 'navigate',
      value: '/newyear-icon-claim',
    },
    order: 3,
  },
  {
    id: 'default-activities',
    name: '精彩活动',
    description: '更多精彩活动敬请期待',
    icon: '🎯',
    type: 'parent',
    status: 'active',
    order: 3,
  },
  {
    id: 'coming-soon',
    name: '即将推出',
    description: '更多活动正在筹备中，敬请期待',
    icon: '🎁',
    type: 'child',
    parentId: 'default-activities',
    status: 'upcoming',
    order: 1,
  },
];

// 获取所有活动
export function getAllActivities(themeConfigOverride?: { isActive: boolean }): Activity[] {
  // 如果传入了主题配置，使用传入的配置；否则从localStorage读取
  const themeConfig = themeConfigOverride || getNewYearThemeConfig();

  return ACTIVITIES
    .map(activity => {
      // 检查是否需要特定主题
      if (activity.themeRequired && !themeConfig.isActive) {
        return null;
      }
      return activity;
    })
    .filter((activity): activity is Activity => activity !== null)
    .sort((a, b) => a.order - b.order);
}

// 获取父活动列表（只返回有可见子活动的父活动）
export function getParentActivities(themeConfigOverride?: { isActive: boolean }): Activity[] {
  const allActivities = getAllActivities(themeConfigOverride);
  const allChildren = allActivities.filter(activity => activity.type === 'child');

  return allActivities
    .filter(activity => {
      // 只返回父活动类型
      if (activity.type !== 'parent') return false;

      // 检查是否有可见的子活动
      const hasVisibleChildren = allChildren.some(
        child => child.parentId === activity.id
      );

      return hasVisibleChildren;
    })
    .sort((a, b) => a.order - b.order);
}

// 获取子活动列表（按父活动分组）
export function getChildrenActivities(parentId: string, themeConfigOverride?: { isActive: boolean }): Activity[] {
  return getAllActivities(themeConfigOverride)
    .filter(activity => activity.type === 'child' && activity.parentId === parentId)
    .sort((a, b) => a.order - b.order);
}

// 根据ID获取活动
export function getActivityById(id: string): Activity | null {
  return getAllActivities().find(activity => activity.id === id) || null;
}

// 获取活动按钮配置（用于活动按钮）
export function getActivityButtonConfig(): { icon: string; text: string } | null {
  const themeConfig = getNewYearThemeConfig();

  if (themeConfig.isActive) {
    // 春节主题显示"春节活动"
    return {
      icon: '🎆',
      text: '春节活动',
    };
  }

  // 默认显示"活动"
  return {
    icon: '🎯',
    text: '活动',
  };
}
