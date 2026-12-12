'use client';

import { useEffect, useRef } from 'react';

interface ContentAnimateProps {
  children: React.ReactNode;
  className?: string;
  delay?: number;
}

/**
 * 震撼内容动画组件 - 段落飞入 + 发光效果
 */
export default function ContentAnimate({ children, className = '', delay = 0 }: ContentAnimateProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    const container = containerRef.current;
    const paragraphs = container.querySelectorAll('p, div > span, li');

    // 为每个段落设置动画延迟
    paragraphs.forEach((p, index) => {
      (p as HTMLElement).style.setProperty('--delay', `${delay + (index * 120)}ms`);
      (p as HTMLElement).style.setProperty('--index', String(index));
      (p as HTMLElement).style.opacity = '0';
      
      // 触发动画
      requestAnimationFrame(() => {
        (p as HTMLElement).style.opacity = '1';
      });
    });
  }, [children, delay]);

  return (
    <div 
      ref={containerRef} 
      className={`content-animate-container ${className}`}
      style={{
        perspective: '1000px',
        transformStyle: 'preserve-3d',
      }}
    >
      {children}
      <style jsx global>{`
        .content-animate-container p,
        .content-animate-container div > span,
        .content-animate-container li {
          animation: epicFadeIn 0.7s cubic-bezier(0.175, 0.885, 0.32, 1.275) forwards var(--delay, 0ms);
          transform-origin: center center;
        }

        @keyframes epicFadeIn {
          0% {
            opacity: 0;
            transform: 
              translateY(50px) 
              translateX(-30px) 
              rotateZ(-5deg) 
              scale(0.9);
            filter: blur(10px);
          }
          50% {
            opacity: 0.8;
            transform: 
              translateY(-10px) 
              translateX(10px) 
              rotateZ(3deg) 
              scale(1.05);
            filter: blur(0px);
            text-shadow: 0 0 20px rgba(59, 130, 246, 0.3);
          }
          70% {
            transform: 
              translateY(5px) 
              translateX(-5px) 
              rotateZ(-2deg) 
              scale(0.98);
          }
          100% {
            opacity: 1;
            transform: 
              translateY(0) 
              translateX(0) 
              rotateZ(0) 
              scale(1);
            filter: blur(0px);
            text-shadow: none;
          }
        }
      `}</style>
    </div>
  );
}
