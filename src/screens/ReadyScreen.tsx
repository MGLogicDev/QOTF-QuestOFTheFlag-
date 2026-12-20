import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { RollingNumber } from '../components/motion/RollingNumber';
import type { ReadyAnimationType } from '../types/game';

interface ReadyScreenProps {
  roundNumber: number;
  countdown: number;
  animationType: ReadyAnimationType;
}

export const ReadyScreen: React.FC<ReadyScreenProps> = ({
  roundNumber,
  countdown,
  animationType,
}) => {
  const prefersReducedMotion = useReducedMotion();

  const cardMotion = (() => {
    if (prefersReducedMotion || animationType === 'none') return {};
    if (animationType === 'bounce') {
      return {
        animate: { y: [0, -14, 0] },
        transition: { duration: 1.1, repeat: Infinity, ease: 'easeInOut' as const },
      };
    }
    if (animationType === 'spin') {
      return {
        animate: { rotate: [0, 360] },
        transition: { duration: 3, repeat: Infinity, ease: 'linear' as const },
      };
    }
    return {
      animate: { scale: [1, 1.05, 1] },
      transition: { duration: 1, repeat: Infinity, ease: 'easeInOut' as const },
    };
  })();

  return (
    <div className="flex flex-col flex-1 items-center justify-center w-full py-12 px-4">
      <motion.div
        {...cardMotion}
        className="unified-panel px-14 py-12 sm:px-20 sm:py-14 text-center flex flex-col items-center gap-4 will-change-transform"
      >
        <span className="text-sm font-medium tracking-widest uppercase text-[var(--text-muted)]">
          Round {roundNumber}
        </span>
        <div className="font-heading text-6xl sm:text-7xl font-black text-[var(--accent-light)] drop-shadow-[0_0_20px_var(--shadow-glow)]">
          <RollingNumber value={Math.max(countdown, 0)} />
        </div>
      </motion.div>
    </div>
  );
};
