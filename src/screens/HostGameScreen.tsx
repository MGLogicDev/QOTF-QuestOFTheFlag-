import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  Check,
  Circle,
  Clock,
  Diamond,
  Hash,
  Square,
  Triangle,
  Users,
  X,
} from 'lucide-react';
import { TugOfWarArena } from '../components/TugOfWarArena';
import { RollingNumber } from '../components/motion/RollingNumber';
import { TactileButton } from '../components/motion/TactileButton';
import { Tooltip } from '../components/motion/Tooltip';
import type { ActiveQuestion, RoomPlayer } from '../types/game';

interface HostGameScreenProps {
  pin: string;
  question: ActiveQuestion;
  roundNumber: number;
  totalQuestions: number;
  timeLeft: number;
  questionTimeLimit: number;
  ropePosition: number;
  lastImpulse: { id: number; delta: number; side: 1 | 2 | 0 };
  players: RoomPlayer[];
  team1Name: string;
  team2Name: string;
  isRevealed: boolean;
  onEndRoom: () => void;
}

const OPTION_STYLES = [
  {
    bg: 'bg-rose-600/85 border-rose-400/70',
    Icon: Triangle,
  },
  {
    bg: 'bg-sky-600/85 border-sky-400/70',
    Icon: Diamond,
  },
  {
    bg: 'bg-amber-600/85 border-amber-400/70',
    Icon: Circle,
  },
  {
    bg: 'bg-emerald-600/85 border-emerald-400/70',
    Icon: Square,
  },
];

export const HostGameScreen: React.FC<HostGameScreenProps> = ({
  pin,
  question,
  roundNumber,
  totalQuestions,
  timeLeft,
  questionTimeLimit,
  ropePosition,
  lastImpulse,
  players,
  team1Name,
  team2Name,
  isRevealed,
  onEndRoom,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const answeredCount = players.filter((p) => p.lastAnswerIdx !== null).length;
  const isUrgent = timeLeft <= 3;
  const timePct = Math.max(0, Math.min(100, (timeLeft / Math.max(1, questionTimeLimit)) * 100));

  const team1Pullers = players
    .filter((p) => p.team === 1)
    .map((p) => ({ id: p.id, name: p.name, emoji: p.emoji }));
  const team2Pullers = players
    .filter((p) => p.team === 2)
    .map((p) => ({ id: p.id, name: p.name, emoji: p.emoji }));

  const voteCounts = [0, 1, 2, 3].map(
    (idx) => players.filter((p) => p.lastAnswerIdx === idx).length,
  );

  return (
    <div className="flex flex-col flex-1 w-full max-w-6xl mx-auto py-3 sm:py-5 px-3 sm:px-6 gap-5">
      {/* Unified Host Broadcast Stage with Micro-Shake on Tug Impulse */}
      <motion.section
        key={`shake-${lastImpulse.id}`}
        animate={
          prefersReducedMotion || lastImpulse.id === 0
            ? undefined
            : { x: [0, -5, 5, -3, 3, 0] }
        }
        transition={{ duration: 0.32, ease: 'easeOut' }}
        className="unified-panel overflow-hidden p-5 sm:p-7 flex flex-col gap-6 will-change-transform"
      >
        {/* Live Broadcast Countdown Progress Bar */}
        <div className="w-full h-2 rounded-full bg-black/40 overflow-hidden -mt-1">
          <motion.div
            animate={{ width: `${timePct}%` }}
            transition={{ duration: 0.45, ease: 'easeOut' }}
            className={`h-full rounded-full ${
              isUrgent
                ? 'bg-gradient-to-r from-rose-500 to-red-400'
                : timePct < 50
                  ? 'bg-gradient-to-r from-amber-400 to-yellow-300'
                  : 'bg-gradient-to-r from-sky-400 to-cyan-300'
            }`}
          />
        </div>
        {/* HUD Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div
            className={`inline-flex items-center gap-2 font-subheading text-xl font-bold ${
              isUrgent ? 'text-[#fca5a5]' : 'text-[var(--accent-light)]'
            }`}
          >
            <Clock
              className={`w-5 h-5 ${isUrgent && !prefersReducedMotion ? 'animate-pulse' : ''}`}
              aria-hidden="true"
            />
            <RollingNumber value={timeLeft} suffix="s" />
          </div>

          <div className="flex items-center gap-5 text-sm sm:text-base text-[var(--text-muted)]">
            <span className="inline-flex items-center gap-1.5" aria-label="Answered players">
              <Users className="w-4 h-4 text-[var(--accent-main)]" />
              <RollingNumber value={answeredCount} className="font-semibold text-[var(--text-bright)]" />
              <span>/ {players.length}</span>
            </span>

            <span className="inline-flex items-center gap-1.5" aria-label="Question progress">
              <Hash className="w-4 h-4" />
              <RollingNumber value={roundNumber} className="font-semibold text-[var(--text-bright)]" />
              <span>/ {totalQuestions}</span>
            </span>

            <span className="hidden sm:inline-block text-xs tracking-widest text-[var(--text-muted)]">
              PIN {pin.slice(0, 3)} {pin.slice(3)}
            </span>

            <Tooltip content="End match" align="right">
              <TactileButton
                variant="icon"
                onClick={onEndRoom}
                aria-label="End match"
                className="p-2"
              >
                <X className="w-4 h-4" />
              </TactileButton>
            </Tooltip>
          </div>
        </div>

        {/* Question */}
        <motion.div
          key={question.id}
          initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 10 }}
          animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
          className="text-center flex flex-col items-center gap-1.5"
        >
          <span className="text-xs sm:text-sm font-medium text-[var(--text-muted)]">
            {question.category}
          </span>
          <h2 className="font-heading text-xl sm:text-3xl font-bold text-[var(--accent-light)] leading-snug max-w-4xl">
            {question.text}
          </h2>
        </motion.div>

        {/* Physics Tug-of-War Arena */}
        <TugOfWarArena
          ropePosition={ropePosition}
          matchResult={
            isRevealed
              ? ropePosition <= 10
                ? 'team1'
                : ropePosition >= 90
                  ? 'team2'
                  : null
              : null
          }
          team1Name={team1Name}
          team2Name={team2Name}
          team1Pullers={team1Pullers}
          team2Pullers={team2Pullers}
          lastImpulse={lastImpulse}
        />

        {/* Kahoot-style 4 Answer Options Display */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
          {question.options.map((opt, idx) => {
            const { bg, Icon } = OPTION_STYLES[idx];
            const isCorrect = idx === question.correct;
            const dimmed = isRevealed && !isCorrect;

            return (
              <motion.div
                key={`${question.id}-${idx}`}
                initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.96 }}
                animate={{
                  opacity: dimmed ? 0.35 : 1,
                  y: 0,
                  scale: isRevealed && isCorrect ? 1.02 : 1,
                }}
                transition={{
                  duration: 0.35,
                  delay: isRevealed ? 0 : idx * 0.05,
                  ease: [0.16, 1, 0.3, 1],
                }}
                className={`relative flex items-center justify-between gap-3 rounded-control border-2 border-b-[5px] border-b-black/40 px-4 py-4 text-white shadow-lg ${bg}`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-black/25 shrink-0">
                    <Icon className="w-4 h-4 fill-current" aria-hidden="true" />
                  </span>
                  <span className="font-body font-bold text-base sm:text-lg leading-snug break-words">
                    {opt}
                  </span>
                </div>

                {isRevealed && (
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="inline-flex items-center gap-1 rounded-md bg-black/30 px-2.5 py-1 text-sm font-bold tabular-nums">
                      {isCorrect && <Check className="w-4 h-4 text-emerald-300" />}
                      <RollingNumber value={voteCounts[idx]} />
                    </span>
                  </div>
                )}
              </motion.div>
            );
          })}
        </div>
      </motion.section>
    </div>
  );
};
