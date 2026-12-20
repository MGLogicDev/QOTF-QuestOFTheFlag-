import React, { useMemo } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import type { ThemeId } from '../types/game';

interface ConfettiOverlayProps {
  theme: ThemeId;
}

export const ConfettiOverlay: React.FC<ConfettiOverlayProps> = ({ theme }) => {
  const prefersReducedMotion = useReducedMotion();

  const pieces = useMemo(() => {
    let colors = ['#38bdf8', '#f43f5e', '#facc15', '#818cf8', '#22c55e'];
    if (theme === 'solar-fiesta') {
      colors = ['#fbbf24', '#fb923c', '#ec4899', '#34d399', '#fef08a'];
    } else if (theme === 'cyber-jungle') {
      colors = ['#a3e635', '#34d399', '#14b8a6', '#fb923c', '#bef264'];
    }
    return Array.from({ length: 36 }, (_, idx) => ({
      id: idx,
      color: colors[idx % colors.length],
      left: `${Math.random() * 96 + 2}%`,
      width: 8 + Math.random() * 8,
      height: 12 + Math.random() * 10,
      delay: Math.random() * 0.7,
      duration: 2.2 + Math.random() * 1.1,
      driftX: (Math.random() - 0.5) * 120,
      spin: (Math.random() > 0.5 ? 1 : -1) * (360 + Math.random() * 360),
    }));
  }, [theme]);

  if (prefersReducedMotion) return null;

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none overflow-hidden z-50"
    >
      {pieces.map((p) => (
        <motion.span
          key={p.id}
          initial={{ y: -24, x: 0, rotate: 0, opacity: 1 }}
          animate={{ y: '106vh', x: p.driftX, rotate: p.spin, opacity: 0 }}
          transition={{
            duration: p.duration,
            delay: p.delay,
            ease: 'easeIn',
          }}
          style={{
            left: p.left,
            width: p.width,
            height: p.height,
            backgroundColor: p.color,
          }}
          className="absolute top-0 rounded-sm shadow-sm will-change-transform"
        />
      ))}
    </div>
  );
};
