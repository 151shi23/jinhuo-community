'use client';

import { ReactNode, useRef, useEffect, useState, useCallback } from 'react';
import { createPortal } from 'react-dom';

// ============== 涟漪按钮组件 ==============
interface RippleButtonProps {
  children: ReactNode;
  onClick?: () => void;
  className?: string;
  disabled?: boolean;
  variant?: 'primary' | 'secondary' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
}

export function RippleButton({
  children,
  onClick,
  className = '',
  disabled = false,
  variant = 'primary',
  size = 'md',
}: RippleButtonProps) {
  const buttonRef = useRef<HTMLButtonElement>(null);

  const createRipple = useCallback((event: React.MouseEvent<HTMLButtonElement>) => {
    const button = buttonRef.current;
    if (!button) return;

    const rect = button.getBoundingClientRect();
    const size = Math.max(rect.width, rect.height) * 2.5;
    const x = event.clientX - rect.left - size / 2;
    const y = event.clientY - rect.top - size / 2;

    const ripple = document.createElement('span');
    ripple.style.cssText = `
      position: absolute;
      width: ${size}px;
      height: ${size}px;
      left: ${x}px;
      top: ${y}px;
      border-radius: 50%;
      background: ${variant === 'primary' ? 'rgba(255, 255, 255, 0.3)' : 'rgba(0, 0, 0, 0.1)'};
      transform: scale(0);
      animation: rippleExpand 0.6s cubic-bezier(0.16, 1, 0.3, 1) forwards;
      pointer-events: none;
    `;

    button.appendChild(ripple);
    ripple.addEventListener('animationend', () => ripple.remove());
  }, [variant]);

  const baseClasses = {
    primary: 'bg-gray-900 text-white hover:bg-gray-800',
    secondary: 'bg-[#23272f] text-[#f9fafb] hover:bg-[#2d323c]',
    ghost: 'bg-transparent text-[#9ca3af] hover:bg-[#23272f]',
  };

  const sizeClasses = {
    sm: 'px-3 py-1.5 text-sm',
    md: 'px-4 py-2 text-base',
    lg: 'px-6 py-3 text-lg',
  };

  return (
    <button
      ref={buttonRef}
      onClick={(e) => {
        createRipple(e);
        onClick?.();
      }}
      disabled={disabled}
      className={`
        relative overflow-hidden
        rounded-xl font-medium
        transition-all duration-300
        active:scale-95
        hover:shadow-lg
        disabled:opacity-50 disabled:cursor-not-allowed
        ${baseClasses[variant]}
        ${sizeClasses[size]}
        ${className}
      `}
    >
      {children}
    </button>
  );
}

// ============== 3D卡片组件 ==============
interface Card3DProps {
  children: ReactNode;
  className?: string;
  maxTilt?: number;
  glareEnabled?: boolean;
  onClick?: () => void;
}

export function Card3D({
  children,
  className = '',
  maxTilt = 10,
  glareEnabled = true,
  onClick,
}: Card3DProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [transform, setTransform] = useState('');
  const [glarePosition, setGlarePosition] = useState({ x: 50, y: 50 });

  const handleMouseMove = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    const card = cardRef.current;
    if (!card) return;

    const rect = card.getBoundingClientRect();
    const centerX = rect.width / 2;
    const centerY = rect.height / 2;
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;

    const rotateX = ((mouseY - centerY) / centerY) * -maxTilt;
    const rotateY = ((mouseX - centerX) / centerX) * maxTilt;

    setTransform(`perspective(1000px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) scale(1.02)`);
    setGlarePosition({
      x: (mouseX / rect.width) * 100,
      y: (mouseY / rect.height) * 100,
    });
  }, [maxTilt]);

  const handleMouseLeave = useCallback(() => {
    setTransform('perspective(1000px) rotateX(0deg) rotateY(0deg) scale(1)');
  }, []);

  return (
    <div
      ref={cardRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      onClick={onClick}
      className={`
        relative overflow-hidden
        transition-all duration-400 ease-out-expo
        rounded-2xl bg-[#181b22] border border-[#2d323c]
        shadow-sm hover:shadow-xl
        ${className}
      `}
      style={{
        transform,
        transition: transform ? 'none' : 'transform 0.5s cubic-bezier(0.16, 1, 0.3, 1)',
      }}
    >
      {children}
      {glareEnabled && (
        <div
          className="absolute inset-0 pointer-events-none opacity-0 hover:opacity-100 transition-opacity duration-300"
          style={{
            background: `radial-gradient(circle at ${glarePosition.x}% ${glarePosition.y}%, rgba(255,255,255,0.4), transparent 60%)`,
          }}
        />
      )}
    </div>
  );
}

// ============== 动画列表容器 ==============
interface AnimatedListProps {
  children: ReactNode[];
  className?: string;
  staggerDelay?: number;
  animation?: 'fadeInUp' | 'slideIn' | 'scaleIn' | 'masonry';
}

export function AnimatedList({
  children,
  className = '',
  staggerDelay = 50,
  animation = 'fadeInUp',
}: AnimatedListProps) {
  const animationClasses = {
    fadeInUp: 'animate-fade-in-up opacity-0',
    slideIn: 'animate-list-item opacity-0',
    scaleIn: 'animate-scale-in opacity-0',
    masonry: 'animate-masonry opacity-0',
  };

  return (
    <div className={className}>
      {children.map((child, index) => (
        <div
          key={index}
          className={animationClasses[animation]}
          style={{
            animationDelay: `${Math.min(index * staggerDelay, 500)}ms`,
            animationFillMode: 'forwards',
          }}
        >
          {child}
        </div>
      ))}
    </div>
  );
}

// ============== 滚动触发动画 ==============
interface ScrollAnimateProps {
  children: ReactNode;
  className?: string;
  animation?: 'fadeInUp' | 'scaleIn' | 'slideInLeft' | 'slideInRight';
  threshold?: number;
}

export function ScrollAnimate({
  children,
  className = '',
  animation = 'fadeInUp',
  threshold = 0.1,
}: ScrollAnimateProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
          observer.disconnect();
        }
      },
      { threshold }
    );

    observer.observe(element);
    return () => observer.disconnect();
  }, [threshold]);

  const animationStyles = {
    fadeInUp: {
      opacity: isVisible ? 1 : 0,
      transform: isVisible ? 'translateY(0)' : 'translateY(30px)',
      filter: isVisible ? 'blur(0)' : 'blur(4px)',
    },
    scaleIn: {
      opacity: isVisible ? 1 : 0,
      transform: isVisible ? 'scale(1)' : 'scale(0.9)',
      filter: isVisible ? 'blur(0)' : 'blur(8px)',
    },
    slideInLeft: {
      opacity: isVisible ? 1 : 0,
      transform: isVisible ? 'translateX(0)' : 'translateX(-30px)',
      filter: isVisible ? 'blur(0)' : 'blur(4px)',
    },
    slideInRight: {
      opacity: isVisible ? 1 : 0,
      transform: isVisible ? 'translateX(0)' : 'translateX(30px)',
      filter: isVisible ? 'blur(0)' : 'blur(4px)',
    },
  };

  return (
    <div
      ref={ref}
      className={className}
      style={{
        ...animationStyles[animation],
        transition: 'all 0.6s cubic-bezier(0.16, 1, 0.3, 1)',
      }}
    >
      {children}
    </div>
  );
}

// ============== 磁吸按钮 ==============
interface MagneticButtonProps {
  children: ReactNode;
  onClick?: () => void;
  className?: string;
  strength?: number;
}

export function MagneticButton({
  children,
  onClick,
  className = '',
  strength = 0.4,
}: MagneticButtonProps) {
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const button = buttonRef.current;
    if (!button) return;

    const handleMouseMove = (e: MouseEvent) => {
      const rect = button.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;

      const deltaX = e.clientX - centerX;
      const deltaY = e.clientY - centerY;
      const distance = Math.sqrt(deltaX ** 2 + deltaY ** 2);
      const maxDistance = Math.max(rect.width, rect.height);

      if (distance < maxDistance) {
        const factor = (1 - distance / maxDistance) * strength;
        button.style.transform = `translate(${deltaX * factor}px, ${deltaY * factor}px)`;
      }
    };

    const handleMouseLeave = () => {
      button.style.transform = 'translate(0, 0)';
      button.style.transition = 'transform 0.3s cubic-bezier(0.16, 1, 0.3, 1)';
    };

    const handleMouseEnter = () => {
      button.style.transition = 'none';
    };

    button.addEventListener('mousemove', handleMouseMove);
    button.addEventListener('mouseleave', handleMouseLeave);
    button.addEventListener('mouseenter', handleMouseEnter);

    return () => {
      button.removeEventListener('mousemove', handleMouseMove);
      button.removeEventListener('mouseleave', handleMouseLeave);
      button.removeEventListener('mouseenter', handleMouseEnter);
    };
  }, [strength]);

  return (
    <button
      ref={buttonRef}
      onClick={onClick}
      className={`transition-transform ${className}`}
    >
      {children}
    </button>
  );
}

// ============== 弹性动画容器 ==============
interface SpringContainerProps {
  children: ReactNode;
  className?: string;
  isOpen: boolean;
}

export function SpringContainer({ children, className = '', isOpen }: SpringContainerProps) {
  return (
    <div
      className={className}
      style={{
        animation: isOpen ? 'physicsSpring 0.6s cubic-bezier(0.68, -0.55, 0.265, 1.55) forwards' : 'none',
        opacity: isOpen ? 1 : 0,
        transform: isOpen ? 'scale(1)' : 'scale(0)',
      }}
    >
      {children}
    </div>
  );
}

// ============== 毛玻璃弹窗 ==============
interface GlassModalProps {
  children: ReactNode;
  isOpen: boolean;
  onClose: () => void;
  className?: string;
}

export function GlassModal({ children, isOpen, onClose, className = '' }: GlassModalProps) {
  const modalRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };

    if (isOpen) {
      document.addEventListener('keydown', handleEscape);
      document.body.style.overflow = 'hidden';
    }

    return () => {
      document.removeEventListener('keydown', handleEscape);
      document.body.style.overflow = '';
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4"
      onClick={onClose}
    >
      {/* 背景遮罩 - 带毛玻璃效果 */}
      <div
        className="absolute inset-0 bg-black/30 backdrop-blur-md"
        style={{
          animation: 'fadeIn 0.2s ease-out',
        }}
      />
      
      {/* 内容 - 带动态模糊进入 */}
      <div
        ref={modalRef}
        onClick={(e) => e.stopPropagation()}
        className={`
          relative z-10
          glass-ultra rounded-2xl
          shadow-2xl
          max-w-lg w-full max-h-[90vh] overflow-auto
          ${className}
        `}
        style={{
          animation: 'motionBlurScale 0.4s cubic-bezier(0.16, 1, 0.3, 1) forwards',
        }}
      >
        {children}
      </div>
    </div>,
    document.body
  );
}

// ============== 页面转场容器 ==============
interface PageTransitionProps {
  children: ReactNode;
  className?: string;
}

export function PageTransition({ children, className = '' }: PageTransitionProps) {
  return (
    <div
      className={className}
      style={{
        animation: 'pageEnter3D 0.5s cubic-bezier(0.16, 1, 0.3, 1) forwards',
      }}
    >
      {children}
    </div>
  );
}

// ============== 骨架屏动画 ==============
interface SkeletonProps {
  className?: string;
  variant?: 'text' | 'circular' | 'rectangular';
  width?: string | number;
  height?: string | number;
}

export function Skeleton({
  className = '',
  variant = 'text',
  width,
  height,
}: SkeletonProps) {
  const variantClasses = {
    text: 'rounded h-4',
    circular: 'rounded-full',
    rectangular: 'rounded-xl',
  };

  return (
    <div
      className={`
        animate-shimmer
        bg-gradient-to-r from-gray-200 via-gray-100 to-gray-200
        bg-[length:200%_100%]
        ${variantClasses[variant]}
        ${className}
      `}
      style={{
        width: width,
        height: height,
      }}
    />
  );
}

// ============== 浮动元素 ==============
interface FloatingElementProps {
  children: ReactNode;
  className?: string;
  duration?: number;
  distance?: number;
}

export function FloatingElement({
  children,
  className = '',
  duration = 3,
  distance = 10,
}: FloatingElementProps) {
  return (
    <div
      className={className}
      style={{
        animation: `float ${duration}s ease-in-out infinite`,
        '--float-distance': `${distance}px`,
      } as React.CSSProperties}
    >
      {children}
    </div>
  );
}

// ============== 点赞动画组件 ==============
interface LikeButtonProps {
  isLiked: boolean;
  onToggle: () => void;
  count?: number;
  className?: string;
}

export function LikeButton({ isLiked, onToggle, count, className = '' }: LikeButtonProps) {
  const [showParticles, setShowParticles] = useState(false);

  const handleClick = () => {
    if (!isLiked) {
      setShowParticles(true);
      setTimeout(() => setShowParticles(false), 600);
    }
    onToggle();
  };

  return (
    <button
      onClick={handleClick}
      className={`
        relative flex items-center gap-1
        transition-all duration-300
        ${isLiked ? 'text-red-500' : 'text-[#6b7280]'}
        hover:scale-110
        active:scale-90
        ${className}
      `}
    >
      <svg
        width="20"
        height="20"
        viewBox="0 0 24 24"
        fill={isLiked ? 'currentColor' : 'none'}
        stroke="currentColor"
        strokeWidth="2"
        style={{
          animation: isLiked ? 'heartbeat 0.6s ease-in-out' : 'none',
        }}
      >
        <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
      </svg>
      
      {count !== undefined && (
        <span
          className="text-sm font-medium"
          style={{
            animation: isLiked ? 'likeCount 0.3s ease-out' : 'none',
          }}
        >
          {count}
        </span>
      )}
      
      {/* 粒子效果 */}
      {showParticles && (
        <div className="absolute inset-0 pointer-events-none">
          {[...Array(6)].map((_, i) => (
            <span
              key={i}
              className="absolute w-2 h-2 bg-red-500 rounded-full"
              style={{
                left: '50%',
                top: '50%',
                '--rotation': `${i * 60}deg`,
                animation: 'likeParticle 0.6s ease-out forwards',
              } as React.CSSProperties}
            />
          ))}
        </div>
      )}
    </button>
  );
}
