import React, { useEffect } from 'react';
import {
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
} from 'framer-motion';

export interface SuccessCheckmarkProps {
  size?: number;
  className?: string;
  strokeColor?: string;
  label?: string;
}

/**
 * Sequential 2-step SVG checkmark:
 * Step 1 draws the outer circle (pathLength 0 -> 1).
 * Step 2 immediately draws the inner checkmark tick (pathLength 0 -> 1).
 */
export const SuccessCheckmark: React.FC<SuccessCheckmarkProps> = ({
  size = 24,
  className = '',
  strokeColor = '#86efac',
  label = 'Success',
}) => {
  const prefersReducedMotion = useReducedMotion();
  const circleLength = useMotionValue(prefersReducedMotion ? 1 : 0);
  const circleOpacity = useMotionValue(prefersReducedMotion ? 1 : 0.4);
  const checkLength = useMotionValue(prefersReducedMotion ? 1 : 0);
  const checkOpacity = useMotionValue(prefersReducedMotion ? 1 : 0);

  useEffect(() => {
    if (prefersReducedMotion) {
      circleLength.set(1);
      circleOpacity.set(1);
      checkLength.set(1);
      checkOpacity.set(1);
      return;
    }

    circleLength.set(0);
    circleOpacity.set(0.4);
    checkLength.set(0);
    checkOpacity.set(0);

    let cancelled = false;

    const c1 = animate(circleLength, 1, {
      duration: 0.32,
      ease: [0.16, 1, 0.3, 1],
    });
    const c2 = animate(circleOpacity, 1, { duration: 0.2 });

    let k1: ReturnType<typeof animate> | null = null;
    let k2: ReturnType<typeof animate> | null = null;

    c1.then(() => {
      if (cancelled) return;
      k2 = animate(checkOpacity, 1, { duration: 0.08 });
      k1 = animate(checkLength, 1, {
        duration: 0.24,
        ease: [0.16, 1, 0.3, 1],
      });
    });

    return () => {
      cancelled = true;
      c1.stop();
      c2.stop();
      k1?.stop();
      k2?.stop();
    };
  }, [prefersReducedMotion, circleLength, circleOpacity, checkLength, checkOpacity]);

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      role="img"
      aria-label={label}
      className={`inline-block shrink-0 ${className}`}
    >
      {/* Step 1: Outer Circle draws from 0 to 1 */}
      <motion.circle
        cx="18"
        cy="18"
        r="15"
        stroke={strokeColor}
        strokeWidth="2.8"
        strokeLinecap="round"
        style={{ pathLength: circleLength, opacity: circleOpacity }}
      />
      {/* Step 2: Inner Checkmark draws immediately after circle finishes */}
      <motion.path
        d="M11 18.5L15.8 23.2L25.5 13.5"
        stroke={strokeColor}
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        style={{ pathLength: checkLength, opacity: checkOpacity }}
      />
    </svg>
  );
};
