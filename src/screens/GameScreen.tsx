import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  Clock,
  Hash,
  Keyboard,
  Lock,
  XCircle,
} from 'lucide-react';
import { TugOfWarArena } from '../components/TugOfWarArena';
import { RollingNumber } from '../components/motion/RollingNumber';
import { SuccessCheckmark } from '../components/motion/SuccessCheckmark';
import { TactileButton } from '../components/motion/TactileButton';
import { Tooltip } from '../components/motion/Tooltip';
import { KEY_SETS } from '../data/constants';
import type { ActiveQuestion, PlayerConfig } from '../types/game';

export type AnswerFeedbackState = 'idle' | 'locked' | 'correct' | 'wrong';

interface GameScreenProps {
  question: ActiveQuestion;
  questionIndex: number;
  totalQuestions: number;
  timeLeft: number;
  questionTimeLimit: number;
  ropePosition: number;
  lastImpulse?: { id: number; delta: number; side: 1 | 2 | 0 };
  p1: PlayerConfig;
  p2: PlayerConfig;
  p1SelectedIdx: number | null;
  p2SelectedIdx: number | null;
  isRevealed: boolean;
  p1Feedback: AnswerFeedbackState;
  p2Feedback: AnswerFeedbackState;
  onSelectOption: (player: 1 | 2, idx: number) => void;
}

export const GameScreen: React.FC<GameScreenProps> = ({
  question,
  questionIndex,
  totalQuestions,
  timeLeft,
  questionTimeLimit,
  ropePosition,
  lastImpulse,
  p1,
  p2,
  p1SelectedIdx,
  p2SelectedIdx,
  isRevealed,
  p1Feedback,
  p2Feedback,
  onSelectOption,
}) => {
  const prefersReducedMotion = useReducedMotion();

  const p1Keys = KEY_SETS[p1.keySet];
  const p2Keys = KEY_SETS[p2.keySet];
  const isUrgent = timeLeft <= 3;
  const timePct = Math.max(0, Math.min(100, (timeLeft / Math.max(1, questionTimeLimit)) * 100));

  const getOptionStateClasses = (
    idx: number,
    selectedIdx: number | null,
  ): string => {
    if (isRevealed) {
      if (idx === question.correct) {
        return 'bg-[var(--correct-bg)] text-[var(--correct-text)] border-emerald-400';
      }
      if (selectedIdx === idx && idx !== question.correct) {
        return 'bg-[var(--wrong-bg)] text-[var(--wrong-text)] border-red-400';
      }
      return 'bg-[var(--surface-input)] text-[var(--text-muted)] border-[var(--border-subtle)] opacity-60';
    }
    if (selectedIdx === idx) {
      return 'bg-[var(--surface-hover)] text-[var(--text-bright)] border-[var(--accent-main)] shadow-[0_0_14px_var(--shadow-glow)]';
    }
    return 'bg-[var(--surface-input)] text-[var(--text-bright)] border-[var(--border-subtle)] hover:border-[var(--accent-main)] hover:bg-[var(--surface-hover)]';
  };

  const renderFeedback = (state: AnswerFeedbackState) => {
    if (state === 'idle') return <span className="h-6" aria-hidden="true" />;
    if (state === 'locked') {
      return (
        <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--accent-mid)]">
          <Lock className="w-4 h-4" aria-hidden="true" />
          Locked
        </span>
      );
    }
    if (state === 'correct') {
      return (
        <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#86efac]">
          <SuccessCheckmark size={20} label="Correct" />
          Correct
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#fca5a5]">
        <XCircle className="w-4 h-4" aria-hidden="true" />
        Wrong
      </span>
    );
  };

  return (
    <div className="flex flex-col flex-1 w-full max-w-6xl mx-auto py-3 sm:py-5 px-3 sm:px-6 gap-5">
      {/* Unified Top Battle Panel with Broadcast Timer Bar & Micro-Shake */}
      <motion.section
        key={`local-shake-${lastImpulse?.id ?? 0}`}
        animate={
          prefersReducedMotion || !lastImpulse || lastImpulse.id === 0
            ? undefined
            : { x: [0, -5, 5, -3, 3, 0] }
        }
        transition={{ duration: 0.32, ease: 'easeOut' }}
        className="unified-panel p-5 sm:p-7 flex flex-col gap-5 will-change-transform"
      >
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
        {/* Clean Icon + RollingNumber HUD Row */}
        <div className="flex items-center justify-between gap-4">
          <div
            className={`inline-flex items-center gap-2 font-subheading text-lg sm:text-xl font-semibold ${
              isUrgent ? 'text-[#fca5a5]' : 'text-[var(--accent-light)]'
            }`}
            aria-label={`Time remaining: ${timeLeft} seconds`}
          >
            <Clock
              className={`w-5 h-5 ${isUrgent && !prefersReducedMotion ? 'animate-pulse' : ''}`}
              aria-hidden="true"
            />
            <RollingNumber value={timeLeft} suffix="s" />
          </div>

          <div
            className="inline-flex items-center gap-1.5 font-subheading text-base sm:text-lg text-[var(--text-muted)]"
            aria-label={`Question ${questionIndex + 1} of ${totalQuestions}`}
          >
            <Hash className="w-4 h-4" aria-hidden="true" />
            <RollingNumber value={questionIndex + 1} />
            <span>/ {totalQuestions}</span>
          </div>
        </div>

        {/* Question Display (clean muted eyebrow, no pill box) */}
        <motion.div
          key={question.id}
          initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 10 }}
          animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
          className="text-center flex flex-col items-center gap-1.5 px-2"
        >
          <span className="text-xs sm:text-sm font-medium text-[var(--text-muted)] tracking-wide">
            {question.category}
          </span>
          <h2 className="font-heading text-xl sm:text-2xl md:text-3xl font-bold text-[var(--accent-light)] leading-snug max-w-3xl">
            {question.text}
          </h2>
        </motion.div>

        {/* Physics Tug-of-War Arena with Articulated Pulling Characters */}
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
          team1Name={p1.name || 'Player 1'}
          team2Name={p2.name || 'Player 2'}
          team1Pullers={[{ id: 'p1', name: p1.name || 'Player 1', emoji: p1.emoji }]}
          team2Pullers={[{ id: 'p2', name: p2.name || 'Player 2', emoji: p2.emoji }]}
          lastImpulse={lastImpulse}
        />
      </motion.section>

      {/* Player Answer Panels */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {[
          {
            num: 1 as const,
            player: p1,
            keys: p1Keys,
            selectedIdx: p1SelectedIdx,
            feedback: p1Feedback,
          },
          {
            num: 2 as const,
            player: p2,
            keys: p2Keys,
            selectedIdx: p2SelectedIdx,
            feedback: p2Feedback,
          },
        ].map(({ num, player, keys, selectedIdx, feedback }) => (
          <section
            key={num}
            className="unified-panel p-5 flex flex-col gap-4"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-xl leading-none" aria-hidden="true">
                  {player.emoji}
                </span>
                <h3 className="font-subheading text-lg font-semibold text-[var(--accent-light)] truncate">
                  {player.name || `Player ${num}`}
                </h3>
                <Tooltip content={`Keys: ${keys.label}`}>
                  <button
                    type="button"
                    aria-label={`Keyboard controls: ${keys.label}`}
                    className="inline-flex items-center gap-1 text-xs text-[var(--text-muted)] hover:text-[var(--text-bright)] px-1.5 py-0.5 rounded-md"
                  >
                    <Keyboard className="w-4 h-4" />
                  </button>
                </Tooltip>
              </div>

              <div className="min-h-[24px] flex items-center">
                {renderFeedback(feedback)}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {question.options.map((opt, idx) => (
                <TactileButton
                  key={idx}
                  variant="option"
                  disabled={selectedIdx !== null || isRevealed}
                  onClick={() => onSelectOption(num, idx)}
                  className={`relative justify-start text-left pl-12 pr-3.5 py-3.5 min-h-[54px] font-body font-semibold ${getOptionStateClasses(
                    idx,
                    selectedIdx,
                  )}`}
                >
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 rounded-md bg-[var(--accent-main)] text-[var(--text-on-accent)] px-2 py-0.5 font-subheading text-xs font-bold">
                    {keys.badges[idx]}
                  </span>
                  <span className="line-clamp-2 text-sm sm:text-base leading-snug">
                    {opt}
                  </span>
                </TactileButton>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
};
