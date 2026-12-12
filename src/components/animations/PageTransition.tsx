'use client';

import { ReactNode, useEffect, useState, useCallback, createContext, useContext } from 'react';
import { useRouter, usePathname } from 'next/navigation';

// ============== 过渡动画上下文 ==============
interface TransitionContextType {
  isTransitioning: boolean;
  transitionType: 'none' | 'slide' | 'fade' | 'scale' | 'flip';
  startTransition: (type?: 'slide' | 'fade' | 'scale' | 'flip') => void;
  endTransition: () => void;
}

const TransitionContext = createContext<TransitionContextType>({
  isTransitioning: false,
  transitionType: 'none',
  startTransition: () => {},
  endTransition: () => {},
});

export const useTransition = () => useContext(TransitionContext);

// ============== 页面过渡动画提供者 ==============
interface PageTransitionProviderProps {
  children: ReactNode;
}

export function PageTransitionProvider({ children }: PageTransitionProviderProps) {
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [transitionType, setTransitionType] = useState<'none' | 'slide' | 'fade' | 'scale' | 'flip'>('none');
  const pathname = usePathname();

  const startTransition = useCallback((type: 'slide' | 'fade' | 'scale' | 'flip' = 'slide') => {
    setTransitionType(type);
    setIsTransitioning(true);
  }, []);

  const endTransition = useCallback(() => {
    setIsTransitioning(false);
    setTransitionType('none');
  }, []);

  // 路由变化时结束过渡
  useEffect(() => {
    if (isTransitioning) {
      const timer = setTimeout(endTransition, 350);
      return () => clearTimeout(timer);
    }
  }, [pathname, isTransitioning, endTransition]);

  return (
    <TransitionContext.Provider value={{ isTransitioning, transitionType, startTransition, endTransition }}>
      {children}
    </TransitionContext.Provider>
  );
}

// ============== 页面过渡动画容器 ==============
interface PageTransitionContainerProps {
  children: ReactNode;
  className?: string;
}

export function PageTransitionContainer({ children, className = '' }: PageTransitionContainerProps) {
  const { isTransitioning, transitionType } = useTransition();
  const pathname = usePathname();
  const [isVisible, setIsVisible] = useState(true);
  const [displayChildren, setDisplayChildren] = useState(children);

  useEffect(() => {
    if (isTransitioning) {
      setIsVisible(false);
    } else {
      setIsVisible(true);
      setDisplayChildren(children);
    }
  }, [isTransitioning, children]);

  const getTransitionStyles = (): React.CSSProperties => {
    if (!isTransitioning) {
      return {
        opacity: 1,
        transform: 'translateX(0) scale(1) rotateY(0deg)',
        filter: 'blur(0)',
        transition: 'all 0.45s cubic-bezier(0.16, 1, 0.3, 1)',
      };
    }

    switch (transitionType) {
      case 'slide':
        return {
          opacity: 0,
          transform: 'translateX(-30px) scale(0.98)',
          filter: 'blur(4px)',
          transition: 'all 0.35s cubic-bezier(0.4, 0, 0.2, 1)',
        };
      case 'fade':
        return {
          opacity: 0,
          transform: 'scale(0.96)',
          filter: 'blur(8px)',
          transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
        };
      case 'scale':
        return {
          opacity: 0,
          transform: 'scale(0.9) translateZ(0)',
          filter: 'blur(12px)',
          transition: 'all 0.35s cubic-bezier(0.34, 1.56, 0.64, 1)',
        };
      case 'flip':
        return {
          opacity: 0,
          transform: 'perspective(800px) rotateY(-15deg) translateX(-20px)',
          filter: 'blur(6px)',
          transition: 'all 0.4s cubic-bezier(0.4, 0, 0.2, 1)',
        };
      default:
        return {
          opacity: 1,
          transform: 'translateX(0) scale(1)',
          filter: 'blur(0)',
          transition: 'all 0.45s cubic-bezier(0.16, 1, 0.3, 1)',
        };
    }
  };

  return (
    <div className={className} style={getTransitionStyles()}>
      {displayChildren}
    </div>
  );
}

// ============== 带过渡的链接组件 ==============
interface TransitionLinkProps {
  href: string;
  children: ReactNode;
  className?: string;
  transitionType?: 'slide' | 'fade' | 'scale' | 'flip';
  onClick?: () => void;
}

export function TransitionLink({ 
  href, 
  children, 
  className = '', 
  transitionType = 'slide',
  onClick 
}: TransitionLinkProps) {
  const router = useRouter();
  const { startTransition } = useTransition();

  const handleClick = (e: React.MouseEvent) => {
    e.preventDefault();
    onClick?.();
    startTransition(transitionType);
    
    // 根据过渡类型设置不同的延迟
    const delays = {
      slide: 150,
      fade: 100,
      scale: 180,
      flip: 200,
    };
    
    setTimeout(() => {
      router.push(href);
    }, delays[transitionType]);
  };

  return (
    <a href={href} onClick={handleClick} className={className}>
      {children}
    </a>
  );
}

// ============== 卡片点击动画包装器 ==============
interface AnimatedCardProps {
  children: ReactNode;
  onClick?: () => void;
  href?: string;
  className?: string;
  transitionType?: 'slide' | 'fade' | 'scale' | 'flip';
  delay?: number;
}

export function AnimatedCard({ 
  children, 
  onClick, 
  href, 
  className = '',
  transitionType = 'slide',
  delay = 0
}: AnimatedCardProps) {
  const router = useRouter();
  const { startTransition } = useTransition();
  const [isPressed, setIsPressed] = useState(false);

  const handleClick = () => {
    if (href) {
      startTransition(transitionType);
      
      const delays = {
        slide: 150,
        fade: 100,
        scale: 180,
        flip: 200,
      };
      
      setTimeout(() => {
        router.push(href);
      }, delays[transitionType]);
    }
    onClick?.();
  };

  return (
    <div
      onClick={handleClick}
      onTouchStart={() => setIsPressed(true)}
      onTouchEnd={() => setIsPressed(false)}
      onMouseDown={() => setIsPressed(true)}
      onMouseUp={() => setIsPressed(false)}
      onMouseLeave={() => setIsPressed(false)}
      className={className}
      style={{
        transform: isPressed ? 'scale(0.97)' : 'scale(1)',
        opacity: isPressed ? 0.85 : 1,
        filter: isPressed ? 'blur(0.5px)' : 'blur(0)',
        transition: 'transform 0.2s cubic-bezier(0.34, 1.56, 0.64, 1), opacity 0.15s ease, filter 0.15s ease',
        cursor: href || onClick ? 'pointer' : 'default',
        willChange: 'transform, opacity, filter',
      }}
    >
      {children}
    </div>
  );
}

// ============== 页面入场动画包装器 ==============
interface PageEnterAnimationProps {
  children: ReactNode;
  className?: string;
  animation?: 'slideIn' | 'fadeIn' | 'scaleIn' | 'slideUp' | 'slideLeft';
  duration?: number;
}

export function PageEnterAnimation({ 
  children, 
  className = '', 
  animation = 'slideIn',
  duration = 450 
}: PageEnterAnimationProps) {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    requestAnimationFrame(() => {
      setIsVisible(true);
    });
  }, []);

  const getAnimationStyles = (): React.CSSProperties => {
    const baseTransition = `all ${duration}ms cubic-bezier(0.16, 1, 0.3, 1)`;
    
    if (!isVisible) {
      switch (animation) {
        case 'slideIn':
          return {
            opacity: 0,
            transform: 'translateX(40px)',
            filter: 'blur(8px)',
            transition: baseTransition,
          };
        case 'fadeIn':
          return {
            opacity: 0,
            transform: 'scale(0.97)',
            filter: 'blur(6px)',
            transition: baseTransition,
          };
        case 'scaleIn':
          return {
            opacity: 0,
            transform: 'scale(0.9)',
            filter: 'blur(12px)',
            transition: baseTransition,
          };
        case 'slideUp':
          return {
            opacity: 0,
            transform: 'translateY(30px)',
            filter: 'blur(6px)',
            transition: baseTransition,
          };
        case 'slideLeft':
          return {
            opacity: 0,
            transform: 'translateX(-40px)',
            filter: 'blur(8px)',
            transition: baseTransition,
          };
        default:
          return {
            opacity: 0,
            transform: 'translateX(40px)',
            transition: baseTransition,
          };
      }
    }

    return {
      opacity: 1,
      transform: 'translateX(0) translateY(0) scale(1)',
      filter: 'blur(0)',
      transition: baseTransition,
    };
  };

  return (
    <div className={className} style={getAnimationStyles()}>
      {children}
    </div>
  );
}

// ============== 丝滑按钮切换组件 ==============
interface SmoothTabButtonProps {
  options: { value: string; label: string; icon?: ReactNode }[];
  value: string;
  onChange: (value: string) => void;
  className?: string;
  variant?: 'pill' | 'underline' | 'filled' | 'segmented';
  size?: 'sm' | 'md' | 'lg';
}

export function SmoothTabButton({
  options,
  value,
  onChange,
  className = '',
  variant = 'segmented',
  size = 'md',
}: SmoothTabButtonProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const containerRef = useState<HTMLDivElement | null>(null)[0];
  const [indicatorStyle, setIndicatorStyle] = useState({ left: 0, width: 0 });

  // 找到当前选中项的索引
  useEffect(() => {
    const index = options.findIndex(opt => opt.value === value);
    if (index !== -1) {
      setActiveIndex(index);
    }
  }, [value, options]);

  const sizeClasses = {
    sm: 'text-xs py-1.5 px-3',
    md: 'text-sm py-2 px-4',
    lg: 'text-base py-2.5 px-5',
  };

  // 分段式控件（iOS风格）
  if (variant === 'segmented') {
    return (
      <div className={`inline-flex bg-[#23272f] rounded-xl p-1 relative ${className}`}>
        {/* 滑动指示器 */}
        <div
          className="absolute top-1 bottom-1 bg-[#181b22] rounded-lg shadow-sm transition-all duration-300 ease-out-expo"
          style={{
            left: `calc(${activeIndex * (100 / options.length)}% + 4px)`,
            width: `calc(${100 / options.length}% - 8px)`,
          }}
        />
        {options.map((option) => (
          <button
            key={option.value}
            onClick={() => onChange(option.value)}
            className={`
              relative z-10 flex items-center justify-center gap-1.5
              ${sizeClasses[size]}
              font-medium rounded-lg
              transition-all duration-200
              ${value === option.value ? 'text-[#f9fafb]' : 'text-[#9ca3af] hover:text-[#e5e7eb]'}
            `}
          >
            {option.icon}
            <span>{option.label}</span>
          </button>
        ))}
      </div>
    );
  }

  // 药丸样式（底部滑动条）
  if (variant === 'pill') {
    return (
      <div className={`inline-flex gap-1 relative ${className}`}>
        {options.map((option) => (
          <button
            key={option.value}
            onClick={() => onChange(option.value)}
            className={`
              relative flex items-center justify-center gap-1.5
              ${sizeClasses[size]}
              font-medium rounded-full
              transition-all duration-300 ease-out-expo
              ${value === option.value 
                ? 'bg-gray-900 text-white shadow-md' 
                : 'text-[#9ca3af] hover:bg-[#23272f]'}
            `}
          >
            {option.icon}
            <span>{option.label}</span>
          </button>
        ))}
      </div>
    );
  }

  // 下划线样式
  if (variant === 'underline') {
    return (
      <div className={`inline-flex gap-6 relative border-b border-[#2d323c] ${className}`}>
        {/* 滑动下划线 */}
        <div
          className="absolute bottom-0 h-0.5 bg-gray-900 transition-all duration-300 ease-out-expo"
          style={{
            left: `${activeIndex * (100 / options.length)}%`,
            width: `${100 / options.length}%`,
          }}
        />
        {options.map((option) => (
          <button
            key={option.value}
            onClick={() => onChange(option.value)}
            className={`
              relative flex items-center justify-center gap-1.5
              ${sizeClasses[size]}
              font-medium pb-3
              transition-all duration-200
              ${value === option.value ? 'text-[#f9fafb]' : 'text-[#6b7280] hover:text-[#9ca3af]'}
            `}
          >
            {option.icon}
            <span>{option.label}</span>
          </button>
        ))}
      </div>
    );
  }

  // 填充样式
  return (
    <div className={`inline-flex bg-[#23272f] rounded-xl overflow-hidden ${className}`}>
      {options.map((option) => (
        <button
          key={option.value}
          onClick={() => onChange(option.value)}
          className={`
            relative flex items-center justify-center gap-1.5
            ${sizeClasses[size]}
            font-medium
            transition-all duration-300 ease-out-expo
            ${value === option.value 
              ? 'bg-gray-900 text-white' 
              : 'text-[#9ca3af] hover:text-[#e5e7eb]'}
          `}
        >
          {option.icon}
          <span>{option.label}</span>
        </button>
      ))}
    </div>
  );
}

// ============== 波纹效果按钮 ==============
interface RippleEffectButtonProps {
  children: ReactNode;
  onClick?: () => void;
  className?: string;
  disabled?: boolean;
  rippleColor?: string;
}

export function RippleEffectButton({
  children,
  onClick,
  className = '',
  disabled = false,
  rippleColor = 'rgba(255, 255, 255, 0.4)',
}: RippleEffectButtonProps) {
  const buttonRef = useState<HTMLButtonElement | null>(null)[0];
  const [, setRipples] = useState<Array<{ x: number; y: number; id: number }>>([]);

  const createRipple = (e: React.MouseEvent<HTMLButtonElement>) => {
    const button = e.currentTarget;
    const rect = button.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const id = Date.now();

    setRipples(prev => [...prev, { x, y, id }]);
    setTimeout(() => {
      setRipples(prev => prev.filter(r => r.id !== id));
    }, 600);
  };

  return (
    <button
      onClick={(e) => {
        createRipple(e);
        onClick?.();
      }}
      disabled={disabled}
      className={`relative overflow-hidden transition-all duration-200 active:scale-95 ${className}`}
    >
      {children}
      {/* CSS波纹 */}
      <style jsx>{`
        button::after {
          content: '';
          position: absolute;
          inset: 0;
          background: radial-gradient(circle at var(--ripple-x, 50%) var(--ripple-y, 50%), ${rippleColor}, transparent 60%);
          opacity: 0;
          transition: opacity 0.3s;
        }
        button:active::after {
          opacity: 1;
        }
      `}</style>
    </button>
  );
}
