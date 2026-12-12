'use client';

import { ReactNode, useRef, useCallback, useState, useEffect } from 'react';

// ============== 动画按钮 - 完整版 ==============
interface AnimatedButtonProps {
  children: ReactNode;
  onClick?: () => void;
  className?: string;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'xs' | 'sm' | 'md' | 'lg';
  disabled?: boolean;
  loading?: boolean;
  icon?: ReactNode;
  fullWidth?: boolean;
  magnetic?: boolean;
}

export function AnimatedButton({
  children,
  onClick,
  className = '',
  variant = 'primary',
  size = 'md',
  disabled = false,
  loading = false,
  icon,
  fullWidth = false,
  magnetic = true,
}: AnimatedButtonProps) {
  const buttonRef = useRef<HTMLButtonElement>(null);
  const [ripples, setRipples] = useState<Array<{ id: number; x: number; y: number }>>([]);
  const [magneticOffset, setMagneticOffset] = useState({ x: 0, y: 0 });
  const [isPressed, setIsPressed] = useState(false);

  const createRipple = useCallback((e: React.MouseEvent<HTMLButtonElement>) => {
    const button = buttonRef.current;
    if (!button) return;

    const rect = button.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const id = Date.now();

    setRipples(prev => [...prev, { id, x, y }]);

    setTimeout(() => {
      setRipples(prev => prev.filter(r => r.id !== id));
    }, 700);
  }, []);

  // 磁吸效果
  useEffect(() => {
    if (!magnetic || disabled) return;

    const button = buttonRef.current;
    if (!button) return;

    const handleMouseMove = (e: MouseEvent) => {
      const rect = button.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;
      const deltaX = e.clientX - centerX;
      const deltaY = e.clientY - centerY;
      const distance = Math.sqrt(deltaX ** 2 + deltaY ** 2);
      const maxDistance = Math.max(rect.width, rect.height) * 1.5;

      if (distance < maxDistance) {
        const factor = (1 - distance / maxDistance) * 0.3;
        setMagneticOffset({ x: deltaX * factor, y: deltaY * factor });
      } else {
        setMagneticOffset({ x: 0, y: 0 });
      }
    };

    const handleMouseLeave = () => {
      setMagneticOffset({ x: 0, y: 0 });
    };

    button.addEventListener('mousemove', handleMouseMove);
    button.addEventListener('mouseleave', handleMouseLeave);

    return () => {
      button.removeEventListener('mousemove', handleMouseMove);
      button.removeEventListener('mouseleave', handleMouseLeave);
    };
  }, [magnetic, disabled]);

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (disabled || loading) return;
    createRipple(e);
    onClick?.();
  };

  const baseClasses = {
    primary: 'bg-gray-900 text-white hover:bg-gray-800 active:bg-gray-700',
    secondary: 'bg-[#23272f] text-[#f9fafb] hover:bg-[#2d323c] active:bg-gray-300',
    ghost: 'bg-transparent text-[#9ca3af] hover:bg-[#23272f] hover:text-[#f9fafb] active:bg-[#2d323c]',
    danger: 'bg-red-500 text-white hover:bg-red-600 active:bg-red-700',
  };

  const sizeClasses = {
    xs: 'px-2 py-1 text-xs gap-1',
    sm: 'px-3 py-1.5 text-sm gap-1.5',
    md: 'px-4 py-2 text-base gap-2',
    lg: 'px-6 py-3 text-lg gap-2',
  };

  return (
    <button
      ref={buttonRef}
      onClick={handleClick}
      disabled={disabled || loading}
      onMouseDown={() => setIsPressed(true)}
      onMouseUp={() => setIsPressed(false)}
      onMouseLeave={() => setIsPressed(false)}
      className={`
        relative overflow-hidden
        inline-flex items-center justify-center
        rounded-xl font-medium
        transition-all duration-300
        will-change-transform
        disabled:opacity-50 disabled:cursor-not-allowed
        ${baseClasses[variant]}
        ${sizeClasses[size]}
        ${fullWidth ? 'w-full' : ''}
        ${isPressed ? 'scale-95' : 'scale-100'}
        ${className}
      `}
      style={{
        transform: `translate(${magneticOffset.x}px, ${magneticOffset.y}px) scale(${isPressed ? 0.95 : 1})`,
        transition: magneticOffset.x === 0 && magneticOffset.y === 0 
          ? 'transform 0.3s cubic-bezier(0.16, 1, 0.3, 1)' 
          : 'transform 0.1s ease-out',
        boxShadow: isPressed 
          ? '0 1px 2px rgba(0, 0, 0, 0.1)'
          : '0 4px 12px rgba(0, 0, 0, 0.1)',
      }}
    >
      {/* 涟漪效果 */}
      {ripples.map(ripple => (
        <span
          key={ripple.id}
          className="absolute rounded-full pointer-events-none"
          style={{
            left: ripple.x,
            top: ripple.y,
            width: 20,
            height: 20,
            transform: 'translate(-50%, -50%)',
            background: variant === 'primary' ? 'rgba(255, 255, 255, 0.3)' : 'rgba(0, 0, 0, 0.1)',
            animation: 'rippleExpand 0.7s cubic-bezier(0.16, 1, 0.3, 1) forwards',
          }}
        />
      ))}
      
      {/* 高光效果 */}
      <span className="absolute inset-0 opacity-0 hover:opacity-100 transition-opacity duration-300 pointer-events-none">
        <span className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent -translate-x-full hover:translate-x-full transition-transform duration-700" />
      </span>

      {/* 加载状态 */}
      {loading && (
        <svg
          className="animate-spin -ml-1 mr-2 h-4 w-4"
          fill="none"
          viewBox="0 0 24 24"
        >
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
        </svg>
      )}
      
      {icon && <span className="flex-shrink-0">{icon}</span>}
      {children}
    </button>
  );
}

// ============== 图标按钮 - 带动画 ==============
interface IconButtonProps {
  icon: ReactNode;
  onClick?: () => void;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
  variant?: 'default' | 'primary' | 'ghost';
  badge?: number;
  disabled?: boolean;
  tooltip?: string;
}

export function IconButton({
  icon,
  onClick,
  className = '',
  size = 'md',
  variant = 'default',
  badge,
  disabled = false,
  tooltip,
}: IconButtonProps) {
  const buttonRef = useRef<HTMLButtonElement>(null);
  const [isPressed, setIsPressed] = useState(false);
  const [showTooltip, setShowTooltip] = useState(false);

  const sizeClasses = {
    sm: 'w-8 h-8',
    md: 'w-10 h-10',
    lg: 'w-12 h-12',
  };

  const variantClasses = {
    default: 'bg-[#23272f] hover:bg-[#2d323c] text-[#9ca3af] hover:text-[#f9fafb]',
    primary: 'bg-gray-900 hover:bg-gray-800 text-white',
    ghost: 'bg-transparent hover:bg-[#23272f] text-[#9ca3af] hover:text-[#f9fafb]',
  };

  return (
    <button
      ref={buttonRef}
      onClick={onClick}
      disabled={disabled}
      onMouseDown={() => setIsPressed(true)}
      onMouseUp={() => setIsPressed(false)}
      onMouseLeave={() => {
        setIsPressed(false);
        setShowTooltip(false);
      }}
      onMouseEnter={() => setShowTooltip(true)}
      className={`
        relative inline-flex items-center justify-center
        rounded-xl
        transition-all duration-200
        will-change-transform
        disabled:opacity-50 disabled:cursor-not-allowed
        ${sizeClasses[size]}
        ${variantClasses[variant]}
        ${className}
      `}
      style={{
        transform: isPressed ? 'scale(0.9)' : 'scale(1)',
        transition: 'transform 0.15s cubic-bezier(0.34, 1.56, 0.64, 1)',
      }}
    >
      {icon}
      
      {/* 徽章 */}
      {badge !== undefined && badge > 0 && (
        <span 
          className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 bg-red-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center animate-scale-in"
        >
          {badge > 99 ? '99+' : badge}
        </span>
      )}
      
      {/* 工具提示 */}
      {tooltip && showTooltip && (
        <div 
          className="absolute -bottom-8 left-1/2 -translate-x-1/2 px-2 py-1 bg-gray-900 text-white text-xs rounded whitespace-nowrap z-50"
          style={{ animation: 'fadeIn 0.2s ease-out' }}
        >
          {tooltip}
        </div>
      )}
    </button>
  );
}

// ============== 切换按钮 - 带动画 ==============
interface ToggleButtonProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  size?: 'sm' | 'md';
  disabled?: boolean;
  label?: string;
}

export function ToggleButton({
  checked,
  onChange,
  size = 'md',
  disabled = false,
  label,
}: ToggleButtonProps) {
  const sizes = {
    sm: { track: 'w-8 h-5', thumb: 'w-3.5 h-3.5', translate: 'translate-x-3.5' },
    md: { track: 'w-11 h-6', thumb: 'w-4 h-4', translate: 'translate-x-5' },
  };

  return (
    <button
      onClick={() => !disabled && onChange(!checked)}
      disabled={disabled}
      className={`
        relative inline-flex items-center gap-2
        ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}
      `}
    >
      <span
        className={`
          relative inline-flex items-center
          rounded-full transition-all duration-300 ease-out-expo
          ${sizes[size].track}
          ${checked ? 'bg-gray-900' : 'bg-[#2d323c]'}
        `}
      >
        <span
          className={`
            absolute left-0.5
            ${sizes[size].thumb}
            bg-[#181b22] rounded-full shadow-md
            transition-transform duration-300 ease-out-expo
            ${checked ? sizes[size].translate : 'translate-x-0'}
          `}
        />
      </span>
      {label && (
        <span className="text-sm text-[#9ca3af]">{label}</span>
      )}
    </button>
  );
}

// ============== 浮动操作按钮 ==============
interface FABProps {
  icon: ReactNode;
  onClick: () => void;
  className?: string;
  extended?: string;
  position?: 'bottom-right' | 'bottom-center' | 'bottom-left';
}

export function FAB({
  icon,
  onClick,
  className = '',
  extended,
  position = 'bottom-right',
}: FABProps) {
  const [isHovered, setIsHovered] = useState(false);
  const [isPressed, setIsPressed] = useState(false);

  const positionClasses = {
    'bottom-right': 'right-4 bottom-20',
    'bottom-center': 'left-1/2 -translate-x-1/2 bottom-20',
    'bottom-left': 'left-4 bottom-20',
  };

  return (
    <button
      onClick={onClick}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onMouseDown={() => setIsPressed(true)}
      onMouseUp={() => setIsPressed(false)}
      className={`
        fixed z-50
        flex items-center justify-center gap-2
        bg-gray-900 text-white
        rounded-full
        shadow-lg
        transition-all duration-300
        will-change-transform
        ${extended ? 'px-5 py-3' : 'w-14 h-14'}
        ${positionClasses[position]}
        ${className}
      `}
      style={{
        transform: isPressed ? 'scale(0.9)' : isHovered ? 'scale(1.05)' : 'scale(1)',
        boxShadow: isHovered 
          ? '0 8px 24px rgba(0, 0, 0, 0.25), 0 4px 8px rgba(0, 0, 0, 0.15)'
          : '0 4px 12px rgba(0, 0, 0, 0.15)',
      }}
    >
      {icon}
      {extended && (
        <span 
          className="text-sm font-medium whitespace-nowrap overflow-hidden"
          style={{
            width: isHovered ? 'auto' : 0,
            opacity: isHovered ? 1 : 0,
            transition: 'all 0.3s ease-out',
          }}
        >
          {extended}
        </span>
      )}
    </button>
  );
}

// ============== 标签按钮 ==============
interface TagButtonProps {
  children: ReactNode;
  selected?: boolean;
  onClick: () => void;
  icon?: ReactNode;
  size?: 'sm' | 'md';
}

export function TagButton({
  children,
  selected = false,
  onClick,
  icon,
  size = 'md',
}: TagButtonProps) {
  const [isPressed, setIsPressed] = useState(false);

  const sizeClasses = {
    sm: 'px-2.5 py-1 text-xs',
    md: 'px-3 py-1.5 text-sm',
  };

  return (
    <button
      onClick={onClick}
      onMouseDown={() => setIsPressed(true)}
      onMouseUp={() => setIsPressed(false)}
      onMouseLeave={() => setIsPressed(false)}
      className={`
        inline-flex items-center gap-1.5 rounded-lg font-medium
        transition-all duration-200
        will-change-transform
        ${sizeClasses[size]}
        ${selected
          ? 'bg-gray-900 text-white shadow-md'
          : 'bg-[#23272f] text-[#9ca3af] hover:bg-[#2d323c]'
        }
      `}
      style={{
        transform: isPressed ? 'scale(0.95)' : 'scale(1)',
        transition: 'transform 0.15s cubic-bezier(0.34, 1.56, 0.64, 1), background-color 0.2s ease',
      }}
    >
      {icon}
      {children}
    </button>
  );
}

// ============== 分段控制器 ==============
interface SegmentedControlProps {
  options: { value: string; label: string; icon?: ReactNode }[];
  value: string;
  onChange: (value: string) => void;
  className?: string;
}

export function SegmentedControl({
  options,
  value,
  onChange,
  className = '',
}: SegmentedControlProps) {
  return (
    <div className={`
      inline-flex p-1 bg-[#23272f] rounded-xl
      ${className}
    `}>
      {options.map((option) => (
        <button
          key={option.value}
          onClick={() => onChange(option.value)}
          className={`
            relative px-3 py-1.5 rounded-lg
            text-sm font-medium
            transition-all duration-300
            flex items-center gap-1.5
            ${value === option.value
              ? 'bg-[#181b22] text-[#f9fafb] shadow-sm'
              : 'text-[#9ca3af] hover:text-[#e5e7eb]'
            }
          `}
        >
          {option.icon}
          {option.label}
        </button>
      ))}
    </div>
  );
}
