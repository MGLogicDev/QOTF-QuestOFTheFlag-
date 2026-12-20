import React, { useEffect } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  Check,
  Circle,
  Clock,
  Crown,
  Diamond,
  Flame,
  Lock,
  LogOut,
  Square,
  Triangle,
  X,
  XCircle,
} from 'lucide-react';
import { TugOfWarArena } from '../components/TugOfWarArena';
import { RollingNumber } from '../components/motion/RollingNumber';
import { SuccessCheckmark } from '../components/motion/SuccessCheckmark';
import { TactileButton } from '../components/motion/TactileButton';
import type { RoomStateSnapshot } from '../types/game';

interface PlayerControllerScreenProps {
  playerId: string;
  snapshot: RoomStateSnapshot | null;
  selectedOptionIdx: number | null;
  onSelectOption: (idx: number) => void;
  onLeave: () => void;
}

const PAD_STYLES = [
  {
    bg: 'bg-rose-600 hover:bg-rose-500 border-rose-300/70',
    Icon: Triangle,
    keyLabel: '1',
  },
  {
    bg: 'bg-sky-600 hover:bg-sky-500 border-sky-300/70',
    Icon: Diamond,
    keyLabel: '2',
  },
  {
    bg: 'bg-amber-600 hover:bg-amber-500 border-amber-300/70',
    Icon: Circle,
    keyLabel: '3',
  },
  {
    bg: 'bg-emerald-600 hover:bg-emerald-500 border-emerald-300/70',
    Icon: Square,
    keyLabel: '4',
  },
];

export const PlayerControllerScreen: React.FC<PlayerControllerScreenProps> = ({
  playerId,
  snapshot,
  selectedOptionIdx,
  onSelectOption,
  onLeave,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const me = snapshot?.players.find((p) => p.id === playerId) ?? null;

  // Allow keyboard 1-4 shortcuts on player controller too
  useEffect(() => {
    if (!snapshot || snapshot.phase !== 'question' || selectedOptionIdx !== null) {
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      const idx = ['1', '2', '3', '4'].indexOf(e.key);
      if (idx !== -1) onSelectOption(idx);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [snapshot, selectedOptionIdx, onSelectOption]);

  if (!snapshot || !me) {
    return (
      <div className="flex flex-col flex-1 items-center justify-center p-6">
        <div className="unified-panel p-8 text-center flex flex-col items-center gap-4 max-w-sm w-full">
          <span className="text-sm text-[var(--text-muted)]">Connecting to room...</span>
          <TactileButton variant="subtle" onClick={onLeave}>
            <LogOut className="w-4 h-4" />
            <span>Leave</span>
          </TactileButton>
        </div>
      </div>
    );
  }

  const teamColor = me.team === 1 ? 'text-sky-300' : 'text-rose-300';
  const teamLabel = me.team === 1 ? snapshot.team1Name : snapshot.team2Name;

  const team1Pullers = snapshot.players
    .filter((p) => p.team === 1)
    .map((p) => ({ id: p.id, name: p.name, emoji: p.emoji }));
  const team2Pullers = snapshot.players
    .filter((p) => p.team === 2)
    .map((p) => ({ id: p.id, name: p.name, emoji: p.emoji }));

  return (
    <div className="flex flex-col flex-1 w-full max-w-2xl mx-auto py-4 sm:py-6 px-3 sm:px-5 gap-5">
      {/* Compact Player Status Bar */}
      <header className="unified-panel px-4 py-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="text-2xl leading-none" aria-hidden="true">
            {me.emoji}
          </span>
          <div className="flex flex-col min-w-0">
            <span className="font-subheading font-semibold text-sm sm:text-base text-[var(--text-bright)] truncate">
              {me.name}
            </span>
            <span className={`text-xs font-medium ${teamColor}`}>
              {teamLabel}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-4">
          {me.streak >= 2 && (
            <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-300">
              <Flame className="w-4 h-4 fill-current" />
              <RollingNumber value={me.streak} />
            </span>
          )}
          <span className="font-subheading font-bold text-base text-[var(--accent-light)]">
            <RollingNumber value={me.score} suffix=" pts" />
          </span>
          <TactileButton
            variant="icon"
            onClick={onLeave}
            aria-label="Leave room"
            className="p-2"
          >
            <LogOut className="w-4 h-4" />
          </TactileButton>
        </div>
      </header>

      {/* LOBBY PHASE */}
      {snapshot.phase === 'lobby' && (
        <motion.section
          initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
          className="unified-panel flex-1 flex flex-col items-center justify-center text-center p-8 gap-4"
        >
          <SuccessCheckmark size={44} label="Joined" />
          <h2 className="font-heading text-2xl sm:text-3xl font-bold text-[var(--accent-light)]">
            You&apos;re in!
          </h2>
          <p className="text-sm text-[var(--text-muted)]">
            Waiting for host to start...
          </p>
        </motion.section>
      )}

      {/* READY PHASE */}
      {snapshot.phase === 'ready' && (
        <section className="unified-panel flex-1 flex flex-col items-center justify-center text-center p-10 gap-3">
          <span className="text-xs uppercase tracking-widest text-[var(--text-muted)]">
            Round {snapshot.roundNumber}
          </span>
          <div className="font-heading text-7xl font-black text-[var(--accent-light)]">
            <RollingNumber value={Math.max(snapshot.readyCount, 0)} />
          </div>
        </section>
      )}

      {/* QUESTION PHASE (Kahoot-style Big Tactile Answer Pads) */}
      {snapshot.phase === 'question' && snapshot.currentQuestion && (
        <section className="unified-panel flex-1 p-5 flex flex-col gap-5">
          <div className="flex items-center justify-between text-sm">
            <span className="text-[var(--text-muted)] font-medium">
              Q{snapshot.roundNumber} / {snapshot.totalQuestions}
            </span>
            <span className="inline-flex items-center gap-1.5 font-subheading font-bold text-[var(--accent-light)]">
              <Clock className="w-4 h-4" />
              <RollingNumber value={snapshot.timeLeft} suffix="s" />
            </span>
          </div>

          <h2 className="font-heading text-lg sm:text-xl font-bold text-center text-[var(--accent-light)] leading-snug">
            {snapshot.currentQuestion.text}
          </h2>

          {selectedOptionIdx !== null ? (
            <div className="flex-1 flex flex-col items-center justify-center gap-3 py-10 text-center">
              <div className="w-12 h-12 rounded-2xl bg-[var(--surface-hover)] border border-[var(--border-strong)] flex items-center justify-center text-[var(--accent-light)]">
                <Lock className="w-6 h-6" />
              </div>
              <span className="font-subheading text-xl font-semibold text-[var(--accent-light)]">
                Locked
              </span>
              <span className="text-xs text-[var(--text-muted)]">
                Waiting for others...
              </span>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 flex-1">
              {snapshot.currentQuestion.options.map((opt, idx) => {
                const { bg, Icon, keyLabel } = PAD_STYLES[idx];
                return (
                  <TactileButton
                    key={idx}
                    variant="option"
                    onClick={() => onSelectOption(idx)}
                    className={`min-h-[84px] sm:min-h-[112px] p-4 justify-start text-left text-white shadow-lg ${bg}`}
                  >
                    <span className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-black/25 shrink-0">
                      <Icon className="w-5 h-5 fill-current" aria-hidden="true" />
                    </span>
                    <span className="flex-1 font-body font-bold text-base sm:text-lg leading-snug">
                      {opt}
                    </span>
                    <span className="text-xs font-subheading opacity-75">
                      {keyLabel}
                    </span>
                  </TactileButton>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* REVEAL PHASE */}
      {snapshot.phase === 'reveal' && (
        <section className="unified-panel flex-1 p-6 flex flex-col items-center justify-center text-center gap-5">
          {me.lastAnswerCorrect ? (
            <>
              <SuccessCheckmark size={52} label="Correct" />
              <h2 className="font-heading text-3xl font-extrabold text-[#86efac]">
                Correct!
              </h2>
              <span className="font-subheading text-lg font-bold text-[var(--accent-light)]">
                +<RollingNumber value={me.lastPointsEarned} /> pts
              </span>
            </>
          ) : (
            <>
              <XCircle className="w-12 h-12 text-[#fca5a5]" />
              <h2 className="font-heading text-3xl font-extrabold text-[#fca5a5]">
                {me.lastAnswerIdx === null ? 'Time Up' : 'Wrong'}
              </h2>
            </>
          )}

          <div className="w-full pt-2">
            <TugOfWarArena
              compact
              ropePosition={snapshot.ropePosition}
              team1Name={snapshot.team1Name}
              team2Name={snapshot.team2Name}
              team1Pullers={team1Pullers}
              team2Pullers={team2Pullers}
              lastImpulse={snapshot.lastImpulse}
            />
          </div>
        </section>
      )}

      {/* SUMMARY PHASE */}
      {snapshot.phase === 'summary' && (
        <section className="unified-panel flex-1 p-8 flex flex-col items-center justify-center text-center gap-6">
          <div className="w-14 h-14 rounded-2xl bg-amber-300/15 border border-amber-300/40 flex items-center justify-center text-amber-300">
            <Crown className="w-7 h-7" />
          </div>
          <h2 className="heading-gradient text-3xl font-extrabold uppercase">
            {snapshot.winnerText}
          </h2>

          <div className="w-full">
            <TugOfWarArena
              compact
              ropePosition={snapshot.ropePosition}
              matchResult={
                snapshot.ropePosition < 50
                  ? 'team1'
                  : snapshot.ropePosition > 50
                    ? 'team2'
                    : 'tie'
              }
              team1Name={snapshot.team1Name}
              team2Name={snapshot.team2Name}
              team1Pullers={team1Pullers}
              team2Pullers={team2Pullers}
            />
          </div>

          <div className="flex items-center gap-6 text-xl font-bold">
            <span className="inline-flex items-center gap-1.5 text-[#86efac]">
              <Check className="w-5 h-5" />
              <RollingNumber value={me.correct} />
            </span>
            <span className="inline-flex items-center gap-1.5 text-[#fca5a5]">
              <X className="w-5 h-5" />
              <RollingNumber value={me.wrong} />
            </span>
          </div>

          <TactileButton variant="primary" onClick={onLeave} className="px-8 py-3">
            <LogOut className="w-4 h-4" />
            <span>Home</span>
          </TactileButton>
        </section>
      )}
    </div>
  );
};
