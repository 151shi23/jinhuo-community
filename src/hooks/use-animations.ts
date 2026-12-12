'use client';

import { useEffect, useRef, useState, useCallback, RefObject } from 'react';

// ============== 涟漪效果 Hook ==============
export function useRipple<T extends HTMLElement = HTMLButtonElement>() {
  const ref = useRef<T>(null);

  const createRipple = useCallback((event: React.MouseEvent<T>) => {
    const element = ref.current;
    if (!element) return;

    const rect = element.getBoundingClientRect();
    const size = Math.max(rect.width, rect.height) * 2;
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
      background: rgba(0, 0, 0, 0.1);
      transform: scale(0);
      animation: rippleExpand 0.6s cubic-bezier(0.16, 1, 0.3, 1) forwards;
      pointer-events: none;
    `;

    // 确保父元素有相对定位
    const computedStyle = window.getComputedStyle(element);
    if (computedStyle.position === 'static') {
      element.style.position = 'relative';
    }
    element.style.overflow = 'hidden';

    element.appendChild(ripple);

    ripple.addEventListener('animationend', () => {
      ripple.remove();
    });
  }, []);

  return { ref, createRipple };
}

// ============== 磁吸效果 Hook ==============
export function useMagnetic<T extends HTMLElement = HTMLButtonElement>(strength: number = 0.3) {
  const ref = useRef<T>(null);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;

    const handleMouseMove = (e: MouseEvent) => {
      const rect = element.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;
      
      const distanceX = e.clientX - centerX;
      const distanceY = e.clientY - centerY;
      
      const distance = Math.sqrt(distanceX ** 2 + distanceY ** 2);
      const maxDistance = Math.max(rect.width, rect.height);
      
      if (distance < maxDistance) {
        const factor = (1 - distance / maxDistance) * strength;
        element.style.transform = `translate(${distanceX * factor}px, ${distanceY * factor}px)`;
      }
    };

    const handleMouseLeave = () => {
      element.style.transform = 'translate(0, 0)';
      element.style.transition = 'transform 0.3s cubic-bezier(0.16, 1, 0.3, 1)';
    };

    const handleMouseEnter = () => {
      element.style.transition = 'none';
    };

    element.addEventListener('mousemove', handleMouseMove);
    element.addEventListener('mouseleave', handleMouseLeave);
    element.addEventListener('mouseenter', handleMouseEnter);

    return () => {
      element.removeEventListener('mousemove', handleMouseMove);
      element.removeEventListener('mouseleave', handleMouseLeave);
      element.removeEventListener('mouseenter', handleMouseEnter);
    };
  }, [strength]);

  return ref;
}

// ============== 3D倾斜效果 Hook ==============
export function useTilt3D<T extends HTMLElement = HTMLDivElement>(
  options: {
    maxTilt?: number;
    perspective?: number;
    scale?: number;
    speed?: number;
  } = {}
) {
  const ref = useRef<T>(null);
  const { maxTilt = 15, perspective = 1000, scale = 1.02, speed = 400 } = options;

  useEffect(() => {
    const element = ref.current;
    if (!element) return;

    const handleMouseMove = (e: MouseEvent) => {
      const rect = element.getBoundingClientRect();
      const centerX = rect.width / 2;
      const centerY = rect.height / 2;
      
      const mouseX = e.clientX - rect.left;
      const mouseY = e.clientY - rect.top;
      
      const rotateX = ((mouseY - centerY) / centerY) * -maxTilt;
      const rotateY = ((mouseX - centerX) / centerX) * maxTilt;
      
      element.style.transform = `perspective(${perspective}px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) scale(${scale})`;
      element.style.transition = `transform ${speed}ms cubic-bezier(0.16, 1, 0.3, 1)`;
    };

    const handleMouseLeave = () => {
      element.style.transform = 'perspective(1000px) rotateX(0deg) rotateY(0deg) scale(1)';
    };

    element.addEventListener('mousemove', handleMouseMove);
    element.addEventListener('mouseleave', handleMouseLeave);

    return () => {
      element.removeEventListener('mousemove', handleMouseMove);
      element.removeEventListener('mouseleave', handleMouseLeave);
    };
  }, [maxTilt, perspective, scale, speed]);

  return ref;
}

// ============== 滚动动画 Hook ==============
export function useScrollAnimation<T extends HTMLElement = HTMLDivElement>(
  options: {
    threshold?: number;
    rootMargin?: string;
    animationClass?: string;
  } = {}
) {
  const ref = useRef<T>(null);
  const [isVisible, setIsVisible] = useState(false);
  const { threshold = 0.1, rootMargin = '0px', animationClass = 'visible' } = options;

  useEffect(() => {
    const element = ref.current;
    if (!element) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
          if (animationClass) {
            element.classList.add(animationClass);
          }
        }
      },
      { threshold, rootMargin }
    );

    observer.observe(element);

    return () => observer.disconnect();
  }, [threshold, rootMargin, animationClass]);

  return { ref, isVisible };
}

// ============== 交错动画 Hook ==============
export function useStaggerAnimation(count: number, baseDelay: number = 50) {
  const getDelay = useCallback((index: number) => {
    // 非线性递增，让后面的元素延迟增长减缓
    const delay = Math.min(index * baseDelay, 400);
    return { animationDelay: `${delay}ms` };
  }, [baseDelay]);

  return { getDelay };
}

// ============== 弹性物理动画 Hook ==============
export function useSpringAnimation(
  initialValue: number = 0,
  config: { tension?: number; friction?: number } = {}
) {
  const { tension = 300, friction = 30 } = config;
  const [value, setValue] = useState(initialValue);
  const animationRef = useRef<number | undefined>(undefined);
  const velocityRef = useRef(0);
  const targetRef = useRef(initialValue);

  const animate = useCallback(() => {
    const spring = tension;
    const damping = friction;
    const current = value;
    const target = targetRef.current;
    
    const force = (target - current) * spring;
    const acceleration = force - velocityRef.current * damping;
    velocityRef.current += acceleration * 0.001;
    
    const newValue = current + velocityRef.current;
    setValue(newValue);

    if (Math.abs(velocityRef.current) > 0.001 || Math.abs(target - newValue) > 0.001) {
      animationRef.current = requestAnimationFrame(animate);
    }
  }, [value, tension, friction]);

  const setTarget = useCallback((newTarget: number) => {
    targetRef.current = newTarget;
    if (animationRef.current) {
      cancelAnimationFrame(animationRef.current);
    }
    animationRef.current = requestAnimationFrame(animate);
  }, [animate]);

  useEffect(() => {
    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, []);

  return { value, setTarget };
}

// ============== 手势检测 Hook ==============
export function useGesture<T extends HTMLElement = HTMLDivElement>() {
  const ref = useRef<T>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const startPosRef = useRef({ x: 0, y: 0 });

  useEffect(() => {
    const element = ref.current;
    if (!element) return;

    const handleTouchStart = (e: TouchEvent) => {
      setIsDragging(true);
      startPosRef.current = {
        x: e.touches[0].clientX,
        y: e.touches[0].clientY,
      };
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (!isDragging) return;
      const deltaX = e.touches[0].clientX - startPosRef.current.x;
      const deltaY = e.touches[0].clientY - startPosRef.current.y;
      setDragOffset({ x: deltaX, y: deltaY });
    };

    const handleTouchEnd = () => {
      setIsDragging(false);
      setDragOffset({ x: 0, y: 0 });
    };

    element.addEventListener('touchstart', handleTouchStart, { passive: true });
    element.addEventListener('touchmove', handleTouchMove, { passive: true });
    element.addEventListener('touchend', handleTouchEnd);

    return () => {
      element.removeEventListener('touchstart', handleTouchStart);
      element.removeEventListener('touchmove', handleTouchMove);
      element.removeEventListener('touchend', handleTouchEnd);
    };
  }, [isDragging]);

  return { ref, isDragging, dragOffset };
}

// ============== 动态模糊 Hook ==============
export function useMotionBlur<T extends HTMLElement = HTMLDivElement>() {
  const ref = useRef<T>(null);
  const lastPosRef = useRef({ x: 0, y: 0 });
  const lastTimeRef = useRef(0);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;

    const handleMove = (e: MouseEvent) => {
      const now = performance.now();
      const deltaTime = now - lastTimeRef.current;
      
      if (deltaTime > 0) {
        const deltaX = e.clientX - lastPosRef.current.x;
        const deltaY = e.clientY - lastPosRef.current.y;
        const velocity = Math.sqrt(deltaX ** 2 + deltaY ** 2) / deltaTime;
        
        // 根据速度计算模糊程度
        const blurAmount = Math.min(velocity * 10, 8);
        element.style.filter = `blur(${blurAmount}px)`;
        
        // 快速消除模糊
        setTimeout(() => {
          element.style.filter = 'blur(0)';
          element.style.transition = 'filter 0.15s ease-out';
        }, 50);
      }
      
      lastPosRef.current = { x: e.clientX, y: e.clientY };
      lastTimeRef.current = now;
    };

    element.addEventListener('mousemove', handleMove);

    return () => {
      element.removeEventListener('mousemove', handleMove);
    };
  }, []);

  return ref;
}

// ============== 视差滚动 Hook ==============
export function useParallax<T extends HTMLElement = HTMLDivElement>(speed: number = 0.5) {
  const ref = useRef<T>(null);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;

    const handleScroll = () => {
      const rect = element.getBoundingClientRect();
      const scrolled = window.scrollY;
      const elementTop = rect.top + scrolled;
      const parallaxOffset = (scrolled - elementTop) * speed;
      
      element.style.transform = `translateY(${parallaxOffset}px)`;
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();

    return () => window.removeEventListener('scroll', handleScroll);
  }, [speed]);

  return ref;
}

// ============== 数字滚动动画 Hook ==============
export function useCountUp(
  end: number,
  options: {
    start?: number;
    duration?: number;
    decimals?: number;
  } = {}
) {
  const { start = 0, duration = 1000, decimals = 0 } = options;
  const [value, setValue] = useState(start);
  const startTimeRef = useRef<number | undefined>(undefined);
  const startValueRef = useRef(start);

  useEffect(() => {
    startValueRef.current = value;
    startTimeRef.current = undefined;

    const animate = (timestamp: number) => {
      if (!startTimeRef.current) {
        startTimeRef.current = timestamp;
      }

      const progress = Math.min((timestamp - startTimeRef.current) / duration, 1);
      const easeProgress = 1 - Math.pow(1 - progress, 3); // easeOutCubic
      
      const currentValue = startValueRef.current + (end - startValueRef.current) * easeProgress;
      setValue(Number(currentValue.toFixed(decimals)));

      if (progress < 1) {
        requestAnimationFrame(animate);
      }
    };

    requestAnimationFrame(animate);
  }, [end, duration, decimals]);

  return value;
}
