'use client';

import { useEffect, useRef, useState, ReactNode, useCallback } from 'react';

interface AnimatedListProps {
  children: ReactNode[];
  className?: string;
  itemClassName?: string;
  staggerDelay?: number;
  threshold?: number;
  rootMargin?: string;
}

// 单个列表项组件
function AnimatedItem({ 
  children, 
  index, 
  isVisible, 
  itemClassName,
  staggerDelay 
}: { 
  children: ReactNode; 
  index: number;
  isVisible: boolean;
  itemClassName?: string;
  staggerDelay: number;
}) {
  const [shouldAnimate, setShouldAnimate] = useState(false);
  const delay = Math.min(index * staggerDelay, 400);

  useEffect(() => {
    if (isVisible) {
      const timer = setTimeout(() => {
        setShouldAnimate(true);
      }, delay);
      return () => clearTimeout(timer);
    }
  }, [isVisible, delay]);

  return (
    <div
      className={`
        ${itemClassName || ''}
        ${shouldAnimate 
          ? 'opacity-100 translate-y-0 scale-100' 
          : 'opacity-0 translate-y-4 scale-[0.98]'
        }
      `}
      style={{
        transition: `all 300ms cubic-bezier(0.23, 1, 0.32, 1) ${delay}ms`,
      }}
    >
      {children}
    </div>
  );
}

export default function AnimatedList({ 
  children, 
  className = '',
  itemClassName = '',
  staggerDelay = 50,
  threshold = 0.1,
  rootMargin = '50px'
}: AnimatedListProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
          observer.disconnect();
        }
      },
      { threshold, rootMargin }
    );

    if (containerRef.current) {
      observer.observe(containerRef.current);
    }

    return () => observer.disconnect();
  }, [threshold, rootMargin]);

  return (
    <div ref={containerRef} className={className}>
      {children.map((child, index) => (
        <AnimatedItem
          key={index}
          index={index}
          isVisible={isVisible}
          itemClassName={itemClassName}
          staggerDelay={staggerDelay}
        >
          {child}
        </AnimatedItem>
      ))}
    </div>
  );
}

// 用于单个元素的动画钩子
export function useAnimatedVisible(
  threshold = 0.1,
  rootMargin = '50px'
): [React.RefObject<HTMLDivElement | null>, boolean] {
  const ref = useRef<HTMLDivElement>(null);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
          observer.disconnect();
        }
      },
      { threshold, rootMargin }
    );

    if (ref.current) {
      observer.observe(ref.current);
    }

    return () => observer.disconnect();
  }, [threshold, rootMargin]);

  return [ref, isVisible];
}

// 弹性缩放动画组件
export function ElasticScale({ 
  children, 
  trigger,
  className = ''
}: { 
  children: ReactNode; 
  trigger: any;
  className?: string;
}) {
  const [animating, setAnimating] = useState(false);
  const prevTriggerRef = useRef(trigger);

  useEffect(() => {
    if (prevTriggerRef.current !== trigger) {
      prevTriggerRef.current = trigger;
      setAnimating(true);
      const timer = setTimeout(() => setAnimating(false), 300);
      return () => clearTimeout(timer);
    }
  }, [trigger]);

  return (
    <div
      className={`
        transition-transform duration-300
        ${className}
        ${animating ? 'animate-elastic' : ''}
      `}
    >
      {children}
    </div>
  );
}

// 涟漪效果组件
export function Ripple({ 
  children, 
  className = '' 
}: { 
  children: ReactNode; 
  className?: string;
}) {
  const [ripples, setRipples] = useState<{ x: number; y: number; id: number }[]>([]);
  const containerRef = useRef<HTMLDivElement>(null);

  const createRipple = useCallback((e: React.MouseEvent) => {
    const container = containerRef.current;
    if (!container) return;

    const rect = container.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const id = Date.now();

    setRipples(prev => [...prev, { x, y, id }]);

    setTimeout(() => {
      setRipples(prev => prev.filter(r => r.id !== id));
    }, 600);
  }, []);

  return (
    <div
      ref={containerRef}
      className={`relative overflow-hidden ${className}`}
      onClick={createRipple}
    >
      {children}
      {ripples.map(ripple => (
        <span
          key={ripple.id}
          className="absolute rounded-full bg-current opacity-20 pointer-events-none animate-ripple"
          style={{
            left: ripple.x - 10,
            top: ripple.y - 10,
            width: 20,
            height: 20,
          }}
        />
      ))}
    </div>
  );
}

// 数值滚动动画组件
export function CountUp({ 
  value, 
  duration = 300,
  className = ''
}: { 
  value: number; 
  duration?: number;
  className?: string;
}) {
  const [displayValue, setDisplayValue] = useState(value);
  const prevValueRef = useRef(value);

  useEffect(() => {
    if (prevValueRef.current !== value) {
      const startValue = prevValueRef.current;
      const diff = value - startValue;
      const startTime = performance.now();

      const animate = (currentTime: number) => {
        const elapsed = currentTime - startTime;
        const progress = Math.min(elapsed / duration, 1);
        
        // 使用 easeOut 缓动
        const easeProgress = 1 - Math.pow(1 - progress, 3);
        const currentValue = Math.round(startValue + diff * easeProgress);
        
        setDisplayValue(currentValue);

        if (progress < 1) {
          requestAnimationFrame(animate);
        }
      };

      requestAnimationFrame(animate);
      prevValueRef.current = value;
    }
  }, [value, duration]);

  return <span className={className}>{displayValue}</span>;
}

// 拖拽回弹动画
export function useDragBounce(
  threshold = 100,
  onTrigger?: () => void
): [
  React.RefObject<HTMLDivElement | null>,
  { x: number; isDragging: boolean },
  () => void
] {
  const ref = useRef<HTMLDivElement>(null);
  const [state, setState] = useState({ x: 0, isDragging: false });
  const startXRef = useRef(0);
  const isDraggingRef = useRef(false);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;

    const handleStart = (e: TouchEvent | MouseEvent) => {
      isDraggingRef.current = true;
      startXRef.current = 'touches' in e ? e.touches[0].clientX : e.clientX;
      setState(prev => ({ ...prev, isDragging: true }));
    };

    const handleMove = (e: TouchEvent | MouseEvent) => {
      if (!isDraggingRef.current) return;
      
      const currentX = 'touches' in e ? e.touches[0].clientX : e.clientX;
      const diff = currentX - startXRef.current;
      
      // 添加阻尼效果
      const dampedDiff = diff * 0.5;
      
      setState(prev => ({ ...prev, x: dampedDiff }));
    };

    const handleEnd = () => {
      isDraggingRef.current = false;
      
      if (Math.abs(state.x) > threshold && onTrigger) {
        onTrigger();
      }
      
      setState({ x: 0, isDragging: false });
    };

    element.addEventListener('touchstart', handleStart, { passive: true });
    element.addEventListener('touchmove', handleMove, { passive: true });
    element.addEventListener('touchend', handleEnd);
    element.addEventListener('mousedown', handleStart);
    element.addEventListener('mousemove', handleMove);
    element.addEventListener('mouseup', handleEnd);
    element.addEventListener('mouseleave', handleEnd);

    return () => {
      element.removeEventListener('touchstart', handleStart);
      element.removeEventListener('touchmove', handleMove);
      element.removeEventListener('touchend', handleEnd);
      element.removeEventListener('mousedown', handleStart);
      element.removeEventListener('mousemove', handleMove);
      element.removeEventListener('mouseup', handleEnd);
      element.removeEventListener('mouseleave', handleEnd);
    };
  }, [state.x, threshold, onTrigger]);

  const reset = useCallback(() => {
    setState({ x: 0, isDragging: false });
  }, []);

  return [ref, state, reset];
}
