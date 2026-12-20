import React from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';

export interface RollingNumberProps {
  value: number;
  className?: string;
  suffix?: string;
  prefix?: string;
}

export const RollingNumber: React.FC<RollingNumberProps> = ({
  value,
  className = '',
  suffix = '',
  prefix = '',
}) => {
  const prefersReducedMotion = useReducedMotion();
  const formatted = String(value);
  const chars = formatted.split('');

  if (prefersReducedMotion) {
    return (
      <span className={`inline-flex items-baseline tabular-nums ${className}`}>
        {prefix}
        {formatted}
        {suffix}
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-baseline tabular-nums ${className}`}
      aria-label={`${prefix}${formatted}${suffix}`}
    >
      {prefix && <span>{prefix}</span>}
      {chars.map((char, idx) => {
        const digitPlaceFromRight = chars.length - 1 - idx;
        return (
          <span
            key={`place-${digitPlaceFromRight}`}
            className="relative inline-flex overflow-hidden h-[1.15em] min-w-[0.6em] leading-[1.15em] items-center justify-center"
          >
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.span
                key={`${digitPlaceFromRight}-${char}`}
                initial={{ y: '85%', opacity: 0 }}
                animate={{ y: '0%', opacity: 1 }}
                exit={{ y: '-85%', opacity: 0 }}
                transition={{
                  type: 'spring',
                  stiffness: 420,
                  damping: 30,
                  mass: 0.7,
                  delay: idx * 0.04,
                }}
                className="inline-block will-change-transform"
              >
                {char}
              </motion.span>
            </AnimatePresence>
          </span>
        );
      })}
      {suffix && <span>{suffix}</span>}
    </span>
  );
};
