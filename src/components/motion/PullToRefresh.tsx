import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
} from 'framer-motion';
import { RefreshCw } from 'lucide-react';
import { SuccessCheckmark } from './SuccessCheckmark';

export interface PullToRefreshProps {
  onRefresh: () => void | Promise<void>;
  children: React.ReactNode;
  className?: string;
  threshold?: number;
}

/**
 * Scrollable container with physical pull-to-refresh resistance.
 * Maps raw finger/pointer pull distance at an exact 0.35 (35%) damping ratio,
 * then snaps back cleanly with spring physics on release.
 */
export const PullToRefresh: React.FC<PullToRefreshProps> = ({
  onRefresh,
  children,
  className = '',
  threshold = 140,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const scrollRef = useRef<HTMLDivElement>(null);
  const startYRef = useRef<number | null>(null);
  const pullingRef = useRef(false);
  const refreshingRef = useRef(false);
  const onRefreshRef = useRef(onRefresh);
  onRefreshRef.current = onRefresh;

  const [refreshing, setRefreshing] = useState(false);
  const [justRefreshed, setJustRefreshed] = useState(false);

  const rawPull = useMotionValue(0);
  // Strict 0.35 (35%) physical damping resistance ratio
  const displacedY = useTransform(rawPull, (dist) => dist * 0.35);
  const indicatorOpacity = useTransform(rawPull, [0, 35, threshold], [0, 0.6, 1]);
  const indicatorRotate = useTransform(rawPull, [0, threshold], [0, 270]);

  const finishPull = useCallback(async () => {
    if (!pullingRef.current) return;
    pullingRef.current = false;
    startYRef.current = null;

    const pulled = rawPull.get();
    if (pulled >= threshold && !refreshingRef.current) {
      refreshingRef.current = true;
      setRefreshing(true);
      try {
        await Promise.resolve(onRefreshRef.current());
      } finally {
        refreshingRef.current = false;
        setRefreshing(false);
        setJustRefreshed(true);
        setTimeout(() => setJustRefreshed(false), 1200);
      }
    }

    animate(rawPull, 0, {
      type: 'spring',
      stiffness: 420,
      damping: 30,
      mass: 0.8,
    });
  }, [rawPull, threshold]);

  useEffect(() => {
    const handleWindowRelease = () => {
      if (pullingRef.current) {
        void finishPull();
      }
    };
    window.addEventListener('pointerup', handleWindowRelease);
    window.addEventListener('pointercancel', handleWindowRelease);
    return () => {
      window.removeEventListener('pointerup', handleWindowRelease);
      window.removeEventListener('pointercancel', handleWindowRelease);
    };
  }, [finishPull]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (refreshingRef.current) return;
    const target = e.target as HTMLElement;
    if (target.closest('input, textarea, select, button, [data-drag-handle]')) {
      return;
    }
    if (scrollRef.current && scrollRef.current.scrollTop <= 0) {
      startYRef.current = e.clientY;
      pullingRef.current = true;
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!pullingRef.current || startYRef.current === null || refreshingRef.current) return;
    const delta = e.clientY - startYRef.current;
    if (delta > 0 && scrollRef.current && scrollRef.current.scrollTop <= 0) {
      rawPull.set(Math.min(delta, threshold * 1.8));
    } else {
      rawPull.set(0);
    }
  };

  return (
    <div
      ref={scrollRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={() => void finishPull()}
      onPointerCancel={() => void finishPull()}
      className={`relative overflow-y-auto overflow-x-hidden touch-pan-y ${className}`}
    >
      <motion.div
        style={{ opacity: justRefreshed ? 1 : indicatorOpacity }}
        className="pointer-events-none flex items-center justify-center h-8 -mb-8 text-[var(--text-muted)]"
        aria-live="polite"
      >
        {justRefreshed ? (
          <SuccessCheckmark size={20} label="Synced" />
        ) : (
          <motion.span
            style={prefersReducedMotion ? undefined : { rotate: indicatorRotate }}
            className="inline-flex items-center gap-1.5 text-xs font-medium"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
          </motion.span>
        )}
      </motion.div>

      <motion.div
        style={prefersReducedMotion ? undefined : { y: displacedY }}
        className="will-change-transform"
      >
        {children}
      </motion.div>
    </div>
  );
};
