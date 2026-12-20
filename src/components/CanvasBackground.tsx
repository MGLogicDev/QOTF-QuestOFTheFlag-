import React, { useEffect, useRef } from 'react';
import { useReducedMotion } from 'framer-motion';
import type { ThemeId } from '../types/game';

interface CanvasBackgroundProps {
  theme: ThemeId;
}

interface Shockwave {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  opacity: number;
  color: string;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  color: string;
}

export const CanvasBackground: React.FC<CanvasBackgroundProps> = ({ theme }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const themeRef = useRef<ThemeId>(theme);
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    themeRef.current = theme;
  }, [theme]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let time = 0;

    const resizeCanvas = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);

    const shockwaves: Shockwave[] = [];
    const clickSparks: Spark[] = [];

    const getPalette = (t: ThemeId) => {
      if (t === 'solar-fiesta') {
        return ['#fbbf24', '#fb923c', '#f43f5e', '#34d399', '#fde047'];
      }
      if (t === 'cyber-jungle') {
        return ['#a3e635', '#34d399', '#2dd4bf', '#fb923c', '#bef264'];
      }
      return ['#38bdf8', '#f43f5e', '#facc15', '#818cf8', '#22d3ee'];
    };

    const handlePointerDown = (e: PointerEvent) => {
      if (prefersReducedMotion) return;
      const colors = getPalette(themeRef.current);
      const primaryColor = colors[Math.floor(Math.random() * colors.length)];
      shockwaves.push({
        x: e.clientX,
        y: e.clientY,
        radius: 6,
        maxRadius: 84,
        opacity: 0.55,
        color: primaryColor,
      });
      for (let i = 0; i < 9; i++) {
        const angle = (Math.PI * 2 * i) / 9 + Math.random() * 0.4;
        const speed = 1.6 + Math.random() * 3.2;
        clickSparks.push({
          x: e.clientX,
          y: e.clientY,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          size: 2 + Math.random() * 2.5,
          life: 1,
          color: colors[i % colors.length],
        });
      }
    };

    window.addEventListener('pointerdown', handlePointerDown, { passive: true });

    // Ambient floating arena particles
    const embers = Array.from({ length: 48 }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      r: Math.random() * 3.5 + 1.5,
      vy: -(Math.random() * 0.75 + 0.25),
      vx: (Math.random() - 0.5) * 0.45,
      phase: Math.random() * Math.PI * 2,
      colorIdx: Math.floor(Math.random() * 5),
    }));

    const drawSpotlight = (
      originX: number,
      angle: number,
      spread: number,
      color: string,
    ) => {
      const length = Math.max(canvas.width, canvas.height) * 1.25;
      const x1 = originX + Math.sin(angle - spread) * length;
      const y1 = Math.cos(angle - spread) * length;
      const x2 = originX + Math.sin(angle + spread) * length;
      const y2 = Math.cos(angle + spread) * length;

      const grad = ctx.createLinearGradient(originX, -20, (x1 + x2) / 2, (y1 + y2) / 2);
      grad.addColorStop(0, color);
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');

      ctx.beginPath();
      ctx.moveTo(originX, -20);
      ctx.lineTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();
    };

    const drawFrame = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      time += 0.012;
      const activeTheme = themeRef.current;
      const palette = getPalette(activeTheme);

      // Sweeping Broadcast Stadium Spotlights
      if (activeTheme === 'neon-stadium') {
        drawSpotlight(
          canvas.width * 0.15,
          Math.sin(time * 0.8) * 0.35 + 0.2,
          0.16,
          'rgba(56, 189, 248, 0.13)',
        );
        drawSpotlight(
          canvas.width * 0.85,
          Math.cos(time * 0.7) * 0.35 - 0.2,
          0.16,
          'rgba(244, 63, 94, 0.12)',
        );
      } else if (activeTheme === 'solar-fiesta') {
        drawSpotlight(
          canvas.width * 0.25,
          Math.sin(time * 0.6) * 0.28 + 0.15,
          0.2,
          'rgba(251, 191, 36, 0.12)',
        );
        drawSpotlight(
          canvas.width * 0.75,
          Math.cos(time * 0.65) * 0.28 - 0.15,
          0.2,
          'rgba(236, 72, 153, 0.1)',
        );

        // Festive Pennants String across top
        const segments = 18;
        const segW = canvas.width / segments;
        for (let i = 0; i < segments; i++) {
          const x1 = i * segW;
          const y1 = 18 + Math.sin(i * 0.5 + time) * 6;
          const x2 = (i + 1) * segW;
          const y2 = 18 + Math.sin((i + 1) * 0.5 + time) * 6;
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.lineTo((x1 + x2) / 2, (y1 + y2) / 2 + 16);
          ctx.closePath();
          ctx.fillStyle = palette[i % palette.length];
          ctx.globalAlpha = 0.42;
          ctx.fill();
          ctx.globalAlpha = 1;
        }
      } else {
        drawSpotlight(
          canvas.width * 0.3,
          Math.sin(time * 0.5) * 0.25 + 0.1,
          0.18,
          'rgba(163, 230, 53, 0.1)',
        );
        drawSpotlight(
          canvas.width * 0.7,
          Math.cos(time * 0.55) * 0.25 - 0.1,
          0.18,
          'rgba(20, 184, 166, 0.11)',
        );
      }

      // Floating Glowing Arena Embers / Fireflies
      for (const e of embers) {
        if (!prefersReducedMotion) {
          e.y += e.vy;
          e.x += e.vx + Math.sin(time + e.phase) * 0.3;
          if (e.y < -12) {
            e.y = canvas.height + 12;
            e.x = Math.random() * canvas.width;
          }
        }
        const pulse = 0.22 + 0.25 * (0.5 + 0.5 * Math.sin(time * 2.2 + e.phase));
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
        ctx.fillStyle = palette[e.colorIdx % palette.length];
        ctx.globalAlpha = pulse;
        ctx.fill();
        ctx.globalAlpha = 1;
      }

      // Interactive Click Shockwaves
      for (let i = shockwaves.length - 1; i >= 0; i--) {
        const s = shockwaves[i];
        s.radius += 2.6;
        s.opacity *= 0.92;
        if (s.radius >= s.maxRadius || s.opacity < 0.02) {
          shockwaves.splice(i, 1);
          continue;
        }
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
        ctx.strokeStyle = s.color;
        ctx.globalAlpha = s.opacity;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      // Interactive Click Sparks
      for (let i = clickSparks.length - 1; i >= 0; i--) {
        const sp = clickSparks[i];
        sp.x += sp.vx;
        sp.y += sp.vy;
        sp.vy += 0.08;
        sp.life -= 0.032;
        if (sp.life <= 0) {
          clickSparks.splice(i, 1);
          continue;
        }
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.size * sp.life, 0, Math.PI * 2);
        ctx.fillStyle = sp.color;
        ctx.globalAlpha = sp.life;
        ctx.fill();
        ctx.globalAlpha = 1;
      }

      if (!prefersReducedMotion) {
        rafId = requestAnimationFrame(drawFrame);
      }
    };

    drawFrame();

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resizeCanvas);
      window.removeEventListener('pointerdown', handlePointerDown);
    };
  }, [prefersReducedMotion]);

  return (
    <>
      <div aria-hidden="true" className="fixed inset-0 arena-grid-bg pointer-events-none z-0 opacity-70" />
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="fixed inset-0 w-screen h-screen pointer-events-none z-0"
      />
    </>
  );
};
