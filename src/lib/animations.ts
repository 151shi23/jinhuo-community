/**
 * OriginOS 6 风格动画系统
 * 特点：非线性缓动、弹性效果、流畅过渡、物理模拟
 */

// ============== 缓动曲线 ==============
export const easings = {
  // 标准缓动 - 最常用
  standard: 'cubic-bezier(0.2, 0, 0, 1)',
  
  // 减速缓动 - 元素进入
  decelerate: 'cubic-bezier(0, 0, 0, 1)',
  
  // 加速缓动 - 元素离开
  accelerate: 'cubic-bezier(0.4, 0, 1, 1)',
  
  // 弹性缓动 - 轻微弹跳
  bounce: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
  
  // 平滑缓动 - 丝滑过渡
  smooth: 'cubic-bezier(0.25, 0.1, 0.25, 1)',
  
  // iOS风格
  ios: 'cubic-bezier(0.23, 1, 0.32, 1)',
  
  // Material Design风格
  material: 'cubic-bezier(0.4, 0, 0.2, 1)',
  
  // 强弹性
  elastic: 'cubic-bezier(0.68, -0.55, 0.265, 1.55)',
};

// ============== 动画时长 ==============
export const durations = {
  instant: 100,
  fast: 150,
  normal: 250,
  slow: 350,
  slower: 500,
  slowest: 700,
};

// ============== 预设动画配置 ==============
export const presets = {
  // 淡入
  fadeIn: {
    opacity: [0, 1],
    duration: durations.normal,
    easing: easings.decelerate,
  },
  
  // 淡出
  fadeOut: {
    opacity: [1, 0],
    duration: durations.normal,
    easing: easings.accelerate,
  },
  
  // 上滑淡入
  slideUp: {
    opacity: [0, 1],
    transform: ['translateY(20px)', 'translateY(0)'],
    duration: durations.normal,
    easing: easings.decelerate,
  },
  
  // 下滑淡出
  slideDown: {
    opacity: [1, 0],
    transform: ['translateY(0)', 'translateY(20px)'],
    duration: durations.normal,
    easing: easings.accelerate,
  },
  
  // 缩放淡入（弹窗）
  scaleIn: {
    opacity: [0, 1],
    transform: ['scale(0.9)', 'scale(1)'],
    duration: durations.slow,
    easing: easings.bounce,
  },
  
  // 缩放淡出（弹窗）
  scaleOut: {
    opacity: [1, 0],
    transform: ['scale(1)', 'scale(0.9)'],
    duration: durations.normal,
    easing: easings.accelerate,
  },
  
  // 弹性缩放
  bounceScale: {
    transform: ['scale(0.95)', 'scale(1.02)', 'scale(1)'],
    duration: durations.slow,
    easing: easings.bounce,
  },
  
  // 点击反馈
  tap: {
    transform: ['scale(1)', 'scale(0.97)', 'scale(1)'],
    duration: durations.fast,
    easing: easings.standard,
  },
  
  // 涟漪效果
  ripple: {
    transform: ['scale(0)', 'scale(2.5)'],
    opacity: [0.5, 0],
    duration: durations.slow,
    easing: easings.decelerate,
  },
};

// ============== 交错动画 ==============
export function staggerDelay(index: number, baseDelay: number = 50): number {
  // 使用非线性递增，让后面的元素延迟更小
  return Math.min(index * baseDelay, 300);
}

// ============== CSS 变量 ==============
export const cssVariables = `
  :root {
    --ease-standard: ${easings.standard};
    --ease-decelerate: ${easings.decelerate};
    --ease-accelerate: ${easings.accelerate};
    --ease-bounce: ${easings.bounce};
    --ease-smooth: ${easings.smooth};
    --ease-ios: ${easings.ios};
    
    --duration-instant: ${durations.instant}ms;
    --duration-fast: ${durations.fast}ms;
    --duration-normal: ${durations.normal}ms;
    --duration-slow: ${durations.slow}ms;
    --duration-slower: ${durations.slower}ms;
  }
`;
