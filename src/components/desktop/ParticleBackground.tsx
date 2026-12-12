'use client';

import React, { useEffect, useRef } from 'react';
import { useIsDesktop } from '@/hooks/use-device';
import { useZhongkaoTheme } from '@/hooks/use-zhongkao-theme';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  opacity: number;
  color: string;
}

/**
 * Subtle floating particle background for desktop.
 * Uses Canvas2D (not Three.js) for zero-dependency, lightweight rendering.
 * Only renders on desktop viewports.
 * During zhongkao theme, particles shift to indigo + amber dual-color.
 */
export default function ParticleBackground() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const isDesktop = useIsDesktop();
  const animationRef = useRef<number>(0);
  const zhongkao = useZhongkaoTheme();

  useEffect(() => {
    if (!isDesktop) return;

    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // 中考主题粒子色：靛蓝 + 琥珀双色
    const zhongkaoColors = [
      'rgba(30, 58, 95, ',   // deep indigo
      'rgba(59, 111, 160, ', // twilight blue
      'rgba(245, 158, 11, ', // amber
      'rgba(217, 119, 6, ',  // dark amber
      'rgba(99, 140, 180, ', // soft blue
    ];

    // 默认粒子色
    const defaultColors = [
      'rgba(251, 146, 60, ', // orange-400
      'rgba(245, 158, 11, ', // amber-500
      'rgba(217, 119, 6, ',  // amber-600
      'rgba(234, 179, 8, ',  // yellow-500
      'rgba(249, 115, 22, ', // orange-500
    ];

    const colors = zhongkao.isActive ? zhongkaoColors : defaultColors;
    // 中考主题连接线颜色
    const connectionColor = zhongkao.isActive ? 'rgba(59, 111, 160, ' : 'rgba(251, 146, 60, ';

    let particles: Particle[] = [];
    const PARTICLE_COUNT = 30;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };

    const initParticles = () => {
      particles = Array.from({ length: PARTICLE_COUNT }, () => ({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        vx: (Math.random() - 0.5) * 0.3,
        vy: (Math.random() - 0.5) * 0.3,
        radius: Math.random() * 2 + 1,
        opacity: Math.random() * 0.15 + 0.03,
        color: colors[Math.floor(Math.random() * colors.length)],
      }));
    };

    const animate = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      for (const p of particles) {
        // Update position
        p.x += p.vx;
        p.y += p.vy;

        // Wrap around
        if (p.x < -10) p.x = canvas.width + 10;
        if (p.x > canvas.width + 10) p.x = -10;
        if (p.y < -10) p.y = canvas.height + 10;
        if (p.y > canvas.height + 10) p.y = -10;

        // Draw glow
        const gradient = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.radius * 4);
        gradient.addColorStop(0, `${p.color}${p.opacity})`);
        gradient.addColorStop(1, `${p.color}0)`);
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius * 4, 0, Math.PI * 2);
        ctx.fillStyle = gradient;
        ctx.fill();

        // Draw core
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fillStyle = `${p.color}${p.opacity * 2})`;
        ctx.fill();
      }

      // Draw connections between nearby particles
      for (let i = 0; i < particles.length; i++) {
        for (let j = i + 1; j < particles.length; j++) {
          const dx = particles[i].x - particles[j].x;
          const dy = particles[i].y - particles[j].y;
          const dist = Math.sqrt(dx * dx + dy * dy);

          if (dist < 150) {
            const lineOpacity = (1 - dist / 150) * 0.04;
            ctx.beginPath();
            ctx.moveTo(particles[i].x, particles[i].y);
            ctx.lineTo(particles[j].x, particles[j].y);
            ctx.strokeStyle = `${connectionColor}${lineOpacity})`;
            ctx.lineWidth = 0.5;
            ctx.stroke();
          }
        }
      }

      animationRef.current = requestAnimationFrame(animate);
    };

    resize();
    initParticles();
    animate();

    window.addEventListener('resize', resize);

    return () => {
      window.removeEventListener('resize', resize);
      cancelAnimationFrame(animationRef.current);
    };
  }, [isDesktop, zhongkao.isActive]);

  if (!isDesktop) return null;

  return (
    <canvas
      ref={canvasRef}
      data-particle-bg
      className="fixed inset-0 pointer-events-none z-0"
      style={{ opacity: 0.6 }}
    />
  );
}
