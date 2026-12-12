/**
 * 设计系统配置
 * 现代化配色方案 - 灰色系为主，强调简洁专业
 */

export const designTokens = {
  // 主色调 - 中性灰
  colors: {
    // 品牌色 - 使用深灰色作为主色
    primary: {
      50: '#fafafa',
      100: '#f4f4f5',
      200: '#e4e4e7',
      300: '#d4d4d8',
      400: '#a1a1aa',
      500: '#71717a',
      600: '#52525b',
      700: '#3f3f46',
      800: '#27272a',
      900: '#18181b',
    },
    
    // 强调色 - 珊瑚红/橙红色（温暖但不过于鲜艳）
    accent: {
      50: '#fff7ed',
      100: '#ffedd5',
      200: '#fed7aa',
      300: '#fdba74',
      400: '#fb923c',
      500: '#f97316',
      600: '#ea580c',
      700: '#c2410c',
      800: '#9a3412',
      900: '#7c2d12',
    },
    
    // 功能色
    success: {
      light: '#dcfce7',
      main: '#22c55e',
      dark: '#16a34a',
    },
    warning: {
      light: '#fef3c7',
      main: '#f59e0b',
      dark: '#d97706',
    },
    error: {
      light: '#fee2e2',
      main: '#ef4444',
      dark: '#dc2626',
    },
    info: {
      light: '#f0f9ff',
      main: '#0ea5e9',
      dark: '#0284c7',
    },
    
    // 背景色
    background: {
      primary: '#ffffff',
      secondary: '#fafafa',
      tertiary: '#f4f4f5',
      inverse: '#18181b',
    },
    
    // 文字色
    text: {
      primary: '#18181b',
      secondary: '#52525b',
      tertiary: '#a1a1aa',
      inverse: '#ffffff',
      disabled: '#d4d4d8',
    },
    
    // 边框色
    border: {
      light: '#f4f4f5',
      main: '#e4e4e7',
      dark: '#d4d4d8',
      focus: '#a1a1aa',
    },
  },
  
  // 间距
  spacing: {
    xs: '4px',
    sm: '8px',
    md: '12px',
    lg: '16px',
    xl: '24px',
    '2xl': '32px',
    '3xl': '48px',
  },
  
  // 圆角
  radius: {
    none: '0',
    sm: '4px',
    md: '8px',
    lg: '12px',
    xl: '16px',
    '2xl': '20px',
    full: '9999px',
  },
  
  // 阴影
  shadows: {
    sm: '0 1px 2px 0 rgba(0, 0, 0, 0.05)',
    md: '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)',
    lg: '0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05)',
    xl: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
  },
  
  // 动画
  transitions: {
    fast: '150ms ease',
    normal: '200ms ease',
    slow: '300ms ease',
    spring: '300ms cubic-bezier(0.34, 1.56, 0.64, 1)',
  },
  
  // 字体
  fontSize: {
    xs: '10px',
    sm: '12px',
    base: '14px',
    lg: '16px',
    xl: '18px',
    '2xl': '20px',
    '3xl': '24px',
    '4xl': '30px',
  },
  
  // 行高
  lineHeight: {
    tight: '1.25',
    normal: '1.5',
    relaxed: '1.75',
  },
};

// 按钮样式预设
export const buttonVariants = {
  // 主要按钮 - 实心
  primary: `
    bg-gray-900 text-white 
    hover:bg-gray-800 
    active:bg-gray-700
    disabled:bg-gray-300 disabled:text-gray-500
  `,
  
  // 次要按钮 - 描边
  secondary: `
    bg-white text-gray-700 border border-gray-300
    hover:bg-gray-50 hover:border-gray-400
    active:bg-gray-100
    disabled:bg-gray-50 disabled:text-gray-400 disabled:border-gray-200
  `,
  
  // 文字按钮
  ghost: `
    bg-transparent text-gray-600
    hover:bg-gray-100 hover:text-gray-900
    active:bg-gray-200
    disabled:text-gray-400
  `,
  
  // 危险按钮
  danger: `
    bg-red-500 text-white
    hover:bg-red-600
    active:bg-red-700
    disabled:bg-gray-300 disabled:text-gray-500
  `,
  
  // 强调按钮
  accent: `
    bg-orange-500 text-white
    hover:bg-orange-600
    active:bg-orange-700
    disabled:bg-gray-300 disabled:text-gray-500
  `,
};

// 按钮尺寸
export const buttonSizes = {
  sm: 'px-3 py-1.5 text-xs rounded-md',
  md: 'px-4 py-2 text-sm rounded-lg',
  lg: 'px-6 py-3 text-base rounded-xl',
};

// 卡片样式
export const cardStyles = {
  base: `
    bg-white 
    rounded-2xl 
    border border-gray-100
    shadow-sm
  `,
  interactive: `
    bg-white 
    rounded-2xl 
    border border-gray-100
    shadow-sm
    hover:shadow-md hover:border-gray-200
    active:scale-[0.99]
    transition-all duration-200
    cursor-pointer
  `,
  elevated: `
    bg-white 
    rounded-2xl 
    shadow-md
  `,
};

// 输入框样式
export const inputStyles = `
  w-full
  px-4 py-3
  bg-gray-50
  border border-gray-200
  rounded-xl
  text-sm text-gray-900
  placeholder:text-gray-400
  focus:bg-white focus:border-gray-400 focus:ring-2 focus:ring-gray-100
  outline-none
  transition-all duration-200
`;

// 标签样式
export const tagStyles = {
  default: 'bg-gray-100 text-gray-600',
  primary: 'bg-gray-900 text-white',
  success: 'bg-green-100 text-green-700',
  warning: 'bg-amber-100 text-amber-700',
  error: 'bg-red-100 text-red-700',
  accent: 'bg-orange-100 text-orange-700',
};
