'use client';

import { useEffect, useRef } from 'react';

interface TextAnimateProps {
  text: string;
  className?: string;
  delay?: number;
  stagger?: number; // 每个字符之间的延迟（毫秒）
}

/**
 * 震撼文字动画组件 - 3D旋转 + 发光 + 弹性跳跃
 */
export default function TextAnimate({ text, className = '', delay = 0, stagger = 40 }: TextAnimateProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    const container = containerRef.current;
    const spans = container.querySelectorAll('span');

    // 为每个字符设置动画延迟
    spans.forEach((span, index) => {
      const charIndex = index;
      const charDelay = delay + (charIndex * stagger);
      (span as HTMLElement).style.setProperty('--delay', `${charDelay}ms`);
      (span as HTMLElement).style.setProperty('--index', String(charIndex));
      (span as HTMLElement).style.opacity = '0';
      
      // 触发动画
      requestAnimationFrame(() => {
        (span as HTMLElement).style.opacity = '1';
      });
    });
  }, [text, delay, stagger]);

  return (
    <div 
      ref={containerRef} 
      className={`text-animate-container ${className}`}
      style={{
        perspective: '1000px',
        transformStyle: 'preserve-3d',
      }}
    >
      {text.split('').map((char, index) => (
        <span
          key={`${char}-${index}`}
          className="text-animate-char inline-block"
          style={{
            display: 'inline-block',
            transformStyle: 'preserve-3d',
            animation: 'epicEnter 0.8s cubic-bezier(0.175, 0.885, 0.32, 1.275) forwards var(--delay, 0ms)',
            whiteSpace: char === ' ' ? 'pre' : 'normal',
            textShadow: '0 0 10px rgba(0,0,0,0.1)',
          }}
        >
          {char === ' ' ? '\u00A0' : char}
        </span>
      ))}
      <style jsx global>{`
        @keyframes epicEnter {
          0% {
            opacity: 0;
            transform: 
              translateY(100px) 
              rotateX(-90deg) 
              rotateY(20deg) 
              rotateZ(-15deg) 
              scale(0.3);
            text-shadow: 
              0 0 20px rgba(0,0,0,0),
              0 0 40px rgba(0,0,0,0),
              0 0 60px rgba(0,0,0,0);
          }
          50% {
            opacity: 0.8;
            transform: 
              translateY(-30px) 
              rotateX(15deg) 
              rotateY(-10deg) 
              rotateZ(10deg) 
              scale(1.2);
            text-shadow: 
              0 0 20px rgba(59, 130, 246, 0.5),
              0 0 40px rgba(59, 130, 246, 0.3),
              0 0 60px rgba(59, 130, 246, 0.1);
          }
          70% {
            transform: 
              translateY(10px) 
              rotateX(-5deg) 
              rotateY(5deg) 
              rotateZ(-5deg) 
              scale(0.95);
          }
          100% {
            opacity: 1;
            transform: 
              translateY(0) 
              rotateX(0) 
              rotateY(0) 
              rotateZ(0) 
              scale(1);
            text-shadow: 
              0 2px 4px rgba(0,0,0,0.1),
              0 0 0 rgba(0,0,0,0);
          }
        }
      `}</style>
    </div>
  );
}
