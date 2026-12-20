import React, { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  ListChecks,
  Monitor,
  SlidersHorizontal,
  Smartphone,
  Swords,
  Users,
  Zap,
} from 'lucide-react';
import { TugOfWarArena } from '../components/TugOfWarArena';
import { TactileButton } from '../components/motion/TactileButton';
import type { ScreenId } from '../types/game';

interface HomeScreenProps {
  questionCount: number;
  team1Name: string;
  team2Name: string;
  team1Emoji: string;
  team2Emoji: string;
  onHostRoom: () => void;
  onJoinRoom: () => void;
  onNavigate: (screen: ScreenId) => void;
  onStartLocalGame: () => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  questionCount,
  team1Name,
  team2Name,
  team1Emoji,
  team2Emoji,
  onHostRoom,
  onJoinRoom,
  onNavigate,
  onStartLocalGame,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const [demoPos, setDemoPos] = useState(50);
  const [demoImpulse, setDemoImpulse] = useState<{
    id: number;
    delta: number;
    side: 1 | 2 | 0;
  }>({ id: 0, delta: 0, side: 0 });

  // Live ambient demo tug-of-war on the title stage!
  useEffect(() => {
    if (prefersReducedMotion) return;
    const interval = setInterval(() => {
      const dir: 1 | 2 = Math.random() > 0.5 ? 1 : 2;
      const delta = dir === 1 ? -7 : 7;
      setDemoPos((prev) => {
        const next = Math.max(30, Math.min(70, prev + delta));
        return next;
      });
      setDemoImpulse((prev) => ({ id: prev.id + 1, delta, side: dir }));
    }, 2400);
    return () => clearInterval(interval);
  }, [prefersReducedMotion]);

  const handleNudgeDemo = () => {
    const dir: 1 | 2 = demoPos >= 50 ? 1 : 2;
    const delta = dir === 1 ? -10 : 10;
    setDemoPos((prev) => Math.max(25, Math.min(75, prev + delta)));
    setDemoImpulse((prev) => ({ id: prev.id + 1, delta, side: dir }));
  };

  return (
    <div className="flex flex-col flex-1 items-center justify-center w-full max-w-5xl mx-auto py-6 sm:py-10 px-4">
      <motion.section
        initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 20, scale: 0.97 }}
        animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
        className="unified-panel w-full p-6 sm:p-10 flex flex-col gap-8"
      >
        {/* Hero Title & Live Interactive Arena Showcase */}
        <div className="flex flex-col items-center text-center gap-5">
          <div className="flex flex-col items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-subheading font-bold uppercase tracking-[0.22em] text-[var(--accent-mid)]">
              <Zap className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
              Live Trivia Tug-of-War
            </span>
            <h1 className="heading-gradient text-4xl sm:text-6xl font-black tracking-tight uppercase leading-none">
              Quest of the Flag
            </h1>
          </div>

          {/* Interactive Live Preview Stage (tap to trigger a tug!) */}
          <div
            onClick={handleNudgeDemo}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') handleNudgeDemo();
            }}
            aria-label="Interactive tug-of-war preview, activate to pull"
            className="w-full cursor-pointer"
          >
            <TugOfWarArena
              compact
              ropePosition={demoPos}
              team1Name={team1Name}
              team2Name={team2Name}
              team1Pullers={[{ id: 'demo-1', name: team1Name, emoji: team1Emoji }]}
              team2Pullers={[{ id: 'demo-2', name: team2Name, emoji: team2Emoji }]}
              lastImpulse={demoImpulse}
            />
          </div>
        </div>

        {/* Primary Arcade Mode Buttons */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <TactileButton
            variant="primary"
            onClick={onHostRoom}
            className="w-full py-4 text-lg sm:text-xl"
          >
            <Monitor className="w-6 h-6" />
            <span>Host Match</span>
          </TactileButton>

          <TactileButton
            variant="secondary"
            onClick={onJoinRoom}
            className="w-full py-4 text-lg sm:text-xl bg-[linear-gradient(180deg,var(--secondary-main),var(--secondary-lip))] border-white/25 border-b-[5px] border-b-black/60 text-white hover:brightness-110"
          >
            <Smartphone className="w-6 h-6" />
            <span>Join with PIN</span>
          </TactileButton>
        </div>

        {/* Utility Dock */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-[var(--border-subtle)]">
          <TactileButton
            variant="secondary"
            onClick={onStartLocalGame}
            className="w-full py-2.5 text-sm"
          >
            <Swords className="w-4 h-4 text-[var(--accent-main)]" />
            <span>Local 1v1</span>
          </TactileButton>

          <TactileButton
            variant="secondary"
            onClick={() => onNavigate('setup-player')}
            className="w-full py-2.5 text-sm"
          >
            <Users className="w-4 h-4 text-[var(--accent-mid)]" />
            <span>Players</span>
          </TactileButton>

          <TactileButton
            variant="secondary"
            onClick={() => onNavigate('setup-questions')}
            className="w-full py-2.5 text-sm"
          >
            <ListChecks className="w-4 h-4 text-[var(--accent-mid)]" />
            <span>Questions</span>
            {questionCount > 0 && (
              <span className="text-xs font-bold text-[var(--accent-light)] tabular-nums">
                {questionCount}
              </span>
            )}
          </TactileButton>

          <TactileButton
            variant="secondary"
            onClick={() => onNavigate('setup-ready')}
            className="w-full py-2.5 text-sm"
          >
            <SlidersHorizontal className="w-4 h-4 text-[var(--accent-mid)]" />
            <span>Settings</span>
          </TactileButton>
        </div>
      </motion.section>
    </div>
  );
};
