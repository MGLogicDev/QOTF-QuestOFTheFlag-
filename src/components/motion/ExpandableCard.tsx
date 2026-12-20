import React from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';

export interface ExpandableCardProps {
  isOpen: boolean;
  children: React.ReactNode;
  className?: string;
}

/**
 * Smooth Card Expansion using explicit ease-out curve [0.16, 1, 0.3, 1]
 * and strict 350ms (0.35s) duration.
 */
export const ExpandableCard: React.FC<ExpandableCardProps> = ({
  isOpen,
  children,
  className = '',
}) => {
  const prefersReducedMotion = useReducedMotion();

  return (
    <AnimatePresence initial={false}>
      {isOpen && (
        <motion.div
          key="expandable-content"
          initial={
            prefersReducedMotion
              ? { opacity: 0 }
              : { opacity: 0, height: 0, scale: 0.98 }
          }
          animate={
            prefersReducedMotion
              ? { opacity: 1 }
              : { opacity: 1, height: 'auto', scale: 1 }
          }
          exit={
            prefersReducedMotion
              ? { opacity: 0 }
              : { opacity: 0, height: 0, scale: 0.98 }
          }
          transition={{
            duration: prefersReducedMotion ? 0.12 : 0.35,
            ease: [0.16, 1, 0.3, 1],
          }}
          className={`overflow-hidden will-change-transform ${className}`}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
};
