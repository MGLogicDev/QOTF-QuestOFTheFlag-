import React from 'react';
import { motion, useReducedMotion, type HTMLMotionProps } from 'framer-motion';

export type TactileButtonVariant =
  | 'primary'
  | 'secondary'
  | 'subtle'
  | 'icon'
  | 'danger'
  | 'option';

export interface TactileButtonProps
  extends Omit<HTMLMotionProps<'button'>, 'children'> {
  variant?: TactileButtonVariant;
  children: React.ReactNode;
}

const SPRING_TRANSITION = {
  type: 'spring' as const,
  stiffness: 500,
  damping: 25,
  mass: 0.8,
};

const VARIANT_CLASSES: Record<TactileButtonVariant, string> = {
  primary:
    'font-heading font-extrabold uppercase tracking-wide bg-[linear-gradient(180deg,var(--accent-light)_0%,var(--accent-main)_55%,var(--accent-strong)_100%)] text-[var(--text-on-accent)] border-2 border-white/40 border-b-[5px] border-b-[var(--accent-lip)] shadow-[0_8px_24px_var(--shadow-glow)] hover:brightness-105 active:border-b-2',
  secondary:
    'font-subheading font-bold bg-[var(--surface-elevated)] text-[var(--text-bright)] border-2 border-[var(--border-strong)] border-b-[4px] border-b-black/50 hover:bg-[var(--surface-hover)] hover:border-[var(--accent-main)] active:border-b-2',
  subtle:
    'font-subheading font-semibold bg-white/5 text-[var(--text-muted)] border border-[var(--border-subtle)] hover:text-[var(--text-bright)] hover:bg-white/10',
  icon:
    'bg-[var(--surface-input)] text-[var(--text-muted)] border-2 border-[var(--border-subtle)] border-b-[3px] border-b-black/50 hover:text-[var(--text-bright)] hover:border-[var(--accent-main)] p-2.5',
  danger:
    'bg-red-500/20 text-red-200 border-2 border-red-400/40 border-b-[3px] border-b-red-900/70 hover:bg-red-500/30 hover:text-white',
  option:
    'border-2 border-b-[5px] transition-colors',
};

export const TactileButton = React.forwardRef<
  HTMLButtonElement,
  TactileButtonProps
>(({ variant = 'secondary', className = '', disabled, children, ...props }, ref) => {
  const prefersReducedMotion = useReducedMotion();

  return (
    <motion.button
      ref={ref}
      type={props.type ?? 'button'}
      disabled={disabled}
      whileTap={prefersReducedMotion || disabled ? undefined : { scale: 0.95 }}
      whileHover={prefersReducedMotion || disabled ? undefined : { y: -2 }}
      transition={SPRING_TRANSITION}
      className={`inline-flex items-center justify-center gap-2 rounded-control px-4 py-2.5 text-sm sm:text-base cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-main)] ${
        variant === 'option'
          ? 'disabled:cursor-default'
          : 'disabled:opacity-45 disabled:cursor-not-allowed'
      } will-change-transform ${VARIANT_CLASSES[variant]} ${className}`}
      {...props}
    >
      {children}
    </motion.button>
  );
});

TactileButton.displayName = 'TactileButton';
