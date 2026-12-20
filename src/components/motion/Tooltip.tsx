import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';

export interface TooltipProps {
  content: string;
  children: React.ReactNode;
  className?: string;
  position?: 'top' | 'bottom';
  align?: 'center' | 'left' | 'right';
}

const POSITION_CLASSES: Record<'top' | 'bottom', string> = {
  top: 'bottom-full mb-2',
  bottom: 'top-full mt-2',
};

const ALIGN_CLASSES: Record<'center' | 'left' | 'right', string> = {
  center: 'left-1/2 -translate-x-1/2',
  left: 'left-0',
  right: 'right-0',
};

export const Tooltip: React.FC<TooltipProps> = ({
  content,
  children,
  className = '',
  position = 'top',
  align = 'center',
}) => {
  const [open, setOpen] = useState(false);

  return (
    <span
      className={`relative inline-flex items-center ${className}`}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
    >
      {children}
      <AnimatePresence>
        {open && (
          <motion.span
            role="tooltip"
            initial={{ opacity: 0, y: position === 'top' ? 4 : -4, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: position === 'top' ? 4 : -4, scale: 0.96 }}
            transition={{ duration: 0.16, ease: 'easeOut' }}
            className={`pointer-events-none absolute z-50 whitespace-nowrap rounded-lg bg-[var(--surface-elevated)] border border-[var(--border-strong)] px-2.5 py-1 text-xs font-medium text-[var(--text-bright)] shadow-lg ${POSITION_CLASSES[position]} ${ALIGN_CLASSES[align]}`}
          >
            {content}
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  );
};
