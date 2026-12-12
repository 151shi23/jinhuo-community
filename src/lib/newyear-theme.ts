/**
 * 新春主题配置
 * 用于管理新春倒计时、主题切换和样式
 */

// 时间API地址（使用本地代理避免 CORS 问题）
export const TIME_API_URL = '/api/time';

// 新春倒计时目标时间（农历新年）
// 这里设置为2026年2月17日（假设的春节日期，可根据实际情况调整）
export const NEW_YEAR_TARGET_DATE = new Date('2026-02-16T00:00:00+08:00');

// 新春主题持续时间（7天）
// 如果用户拥有永久权限，则永不过期
export const NEW_YEAR_THEME_DURATION = 7 * 24 * 60 * 60 * 1000; // 7天（毫秒）

// 新春主题配置
export interface NewYearThemeConfig {
  isActive: boolean;
  startDate: Date | null;
  endDate: Date | null;
  colors: {
    primary: string;
    secondary: string;
    accent: string;
    background: string;
    text: string;
  };
  decorations: {
    lanterns: boolean;
    fireworks: boolean;
    goldCoins: boolean;
  };
}

// 检查是否有永久新春图标权限（同步版本，用于初始化）
function hasNewYearIconPermissionSync(): boolean {
  try {
    const userStr = typeof window !== 'undefined' ? localStorage.getItem('user') : null;
    if (!userStr) return false;
    
    const userData = JSON.parse(userStr);
    if (!userData.id) return false;
    
    // 检查localStorage中是否有永久权限标记
    const hasPermission = typeof window !== 'undefined' ? localStorage.getItem('newYearIconPermanentPermission') : null;
    return hasPermission === 'true';
  } catch (error) {
    console.error('检查新春图标权限失败:', error);
    return false;
  }
}

// 获取新春主题配置
export function getNewYearThemeConfig(): NewYearThemeConfig {
  // 新春主题已关闭 - 立即返回关闭状态
  return {
    isActive: false,
    startDate: null,
    endDate: null,
    colors: {
      primary: '#3B82F6', // 默认蓝色
      secondary: '#10B981', // 默认绿色
      accent: '#8B5CF6', // 默认紫色
      background: '#F9FAFB', // 默认灰色背景
      text: '#111827', // 默认深色文字
    },
    decorations: {
      lanterns: false,
      fireworks: false,
      goldCoins: false,
    },
  };
  
  // 原逻辑已禁用 - 新春主题已关闭
  /*
  // 从localStorage读取新春开始时间
  const startDateStr = typeof window !== 'undefined' ? localStorage.getItem('newYearStartDate') : null;

  if (startDateStr) {
    const startDate = new Date(startDateStr);
    const endDate = new Date(startDate.getTime() + NEW_YEAR_THEME_DURATION);
    const now = new Date();

    // 检查是否过期
    const isExpired = now > endDate;

    if (!isExpired) {
      // 还在新春期间
      return {
        isActive: true,
        startDate,
        endDate,
        colors: {
          primary: '#D32F2F', // 中国红
          secondary: '#FFC107', // 金色
          accent: '#FF5722', // 橙红色
          background: '#FFF8E1', // 浅黄色背景
          text: '#212121', // 深色文字
        },
        decorations: {
          lanterns: true,
          fireworks: true,
          goldCoins: true,
        },
      };
    } else {
      // 已过期，检查是否有永久权限
      if (hasNewYearIconPermissionSync()) {
        // 有永久权限，重新激活新春主题（永不过期）
        // 设置过期时间为10年后
        const permanentEndDate = new Date(startDate.getTime() + 10 * 365 * 24 * 60 * 60 * 1000);
        
        // 更新localStorage中的过期时间标记
        if (typeof window !== 'undefined') {
          localStorage.setItem('newYearStartDate', startDate.toISOString());
          localStorage.setItem('newYearIsPermanent', 'true');
        }
        
        return {
          isActive: true,
          startDate,
          endDate: permanentEndDate,
          colors: {
            primary: '#D32F2F', // 中国红
            secondary: '#FFC107', // 金色
            accent: '#FF5722', // 橙红色
            background: '#FFF8E1', // 浅黄色背景
            text: '#212121', // 深色文字
          },
          decorations: {
            lanterns: true,
            fireworks: true,
            goldCoins: true,
          },
        };
      } else {
        // 没有永久权限，清理
        if (typeof window !== 'undefined') {
          localStorage.removeItem('newYearStartDate');
          localStorage.removeItem('newYearIsPermanent');
        }
      }
    }
  }

  return {
    isActive: false,
    startDate: null,
    endDate: null,
    colors: {
      primary: '#3B82F6', // 默认蓝色
      secondary: '#10B981', // 默认绿色
      accent: '#8B5CF6', // 默认紫色
      background: '#F9FAFB', // 默认灰色背景
      text: '#111827', // 默认深色文字
    },
    decorations: {
      lanterns: false,
      fireworks: false,
      goldCoins: false,
    },
  };
  */
}

// 启动新春主题
export function startNewYearTheme(): void {
  if (typeof window === 'undefined') return;
  const startDate = new Date();
  localStorage.setItem('newYearStartDate', startDate.toISOString());
  localStorage.setItem('newYearIsPermanent', 'true'); // 标记为永久权限
  localStorage.setItem('newYearIconPermanentPermission', 'true'); // 保存永久权限标记
}

// 获取准确的服务器时间
async function getAccurateTime(): Promise<Date> {
  try {
    const response = await fetch(TIME_API_URL);
    if (response.ok) {
      const data = await response.json();
      // API返回格式: {"time": "2026-01-28 15:30:00", "timestamp": 1738072200}
      if (data.timestamp) {
        return new Date(data.timestamp * 1000);
      } else if (data.time) {
        return new Date(data.time);
      }
    }
  } catch (error) {
    console.warn('获取服务器时间失败，使用本地时间:', error);
  }
  // 如果API失败，返回本地时间
  return new Date();
}

// 计算倒计时（使用本地时间）
export function getNewYearCountdown(): {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  isReached: boolean;
} {
  const now = new Date();
  const target = NEW_YEAR_TARGET_DATE;
  const diff = target.getTime() - now.getTime();

  if (diff <= 0) {
    return {
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      isReached: true,
    };
  }

  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
  const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
  const seconds = Math.floor((diff % (1000 * 60)) / 1000);

  return {
    days,
    hours,
    minutes,
    seconds,
    isReached: false,
  };
}

// 计算倒计时（使用服务器时间）
export async function getAccurateNewYearCountdown(): Promise<{
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  isReached: boolean;
}> {
  const now = await getAccurateTime();
  const target = NEW_YEAR_TARGET_DATE;
  const diff = target.getTime() - now.getTime();

  if (diff <= 0) {
    return {
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      isReached: true,
    };
  }

  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
  const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
  const seconds = Math.floor((diff % (1000 * 60)) / 1000);

  return {
    days,
    hours,
    minutes,
    seconds,
    isReached: false,
  };
}

// 格式化倒计时显示
export function formatCountdown(countdown: {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
}): string {
  const { days, hours, minutes, seconds } = countdown;

  const parts: string[] = [];

  if (days > 0) {
    parts.push(`${days}天`);
  }

  parts.push(`${hours.toString().padStart(2, '0')}时`);
  parts.push(`${minutes.toString().padStart(2, '0')}分`);
  parts.push(`${seconds.toString().padStart(2, '0')}秒`);

  return parts.join('');
}
