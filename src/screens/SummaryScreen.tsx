import React, { useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  Check,
  ChevronDown,
  Crown,
  MessageSquare,
  RotateCcw,
  Send,
  Star,
  X,
} from 'lucide-react';
import {
  TugOfWarArena,
  type ArenaMatchResult,
  type ArenaPuller,
} from '../components/TugOfWarArena';
import { ExpandableCard } from '../components/motion/ExpandableCard';
import { RollingNumber } from '../components/motion/RollingNumber';
import { SuccessCheckmark } from '../components/motion/SuccessCheckmark';
import { TactileButton } from '../components/motion/TactileButton';
import { Tooltip } from '../components/motion/Tooltip';
import type { PlayerConfig, PlayerStats } from '../types/game';

interface SummaryScreenProps {
  winnerText: string;
  ropePosition: number;
  matchResult: ArenaMatchResult;
  p1: PlayerConfig;
  p2: PlayerConfig;
  team1Pullers?: ArenaPuller[];
  team2Pullers?: ArenaPuller[];
  p1Stats: PlayerStats;
  p2Stats: PlayerStats;
  onReplay: () => void;
  onPlayClick: () => void;
}

export const SummaryScreen: React.FC<SummaryScreenProps> = ({
  winnerText,
  ropePosition,
  matchResult,
  p1,
  p2,
  team1Pullers,
  team2Pullers,
  p1Stats,
  p2Stats,
  onReplay,
  onPlayClick,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [rating, setRating] = useState(0);
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState<'idle' | 'success' | 'error'>('idle');

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    onPlayClick();

    if (rating === 0) {
      window.alert('Please select a star rating before submitting.');
      return;
    }

    setSubmitting(true);
    setStatus('idle');

    const formData = new FormData();
    formData.append('rating', String(rating));
    formData.append('message', message);

    try {
      const response = await fetch('https://formspree.io/f/mgaekzer', {
        method: 'POST',
        body: formData,
        headers: { Accept: 'application/json' },
      });
      if (response.ok) {
        setStatus('success');
        setRating(0);
        setMessage('');
      } else {
        setStatus('error');
      }
    } catch {
      setStatus('error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col flex-1 items-center justify-center w-full py-10 px-4 gap-6">
      {/* Unified Summary & Scoreboard Container (merged nested stat cards/rows) */}
      <motion.section
        initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 18, scale: 0.98 }}
        animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
        className="unified-panel w-full max-w-2xl px-6 py-8 sm:px-10 sm:py-10 text-center flex flex-col gap-9"
      >
        {/* Winner Header with Rotating Victory Sunburst */}
        <div className="relative flex flex-col items-center gap-3 pt-1">
          <div className="relative flex items-center justify-center">
            <div
              aria-hidden="true"
              className="sunburst-spin absolute w-28 h-28 rounded-full opacity-25 pointer-events-none"
              style={{
                background:
                  'conic-gradient(from 0deg, transparent 0deg 20deg, #facc15 20deg 40deg, transparent 40deg 60deg, #facc15 60deg 80deg, transparent 80deg 100deg, #facc15 100deg 120deg, transparent 120deg 140deg, #facc15 140deg 160deg, transparent 160deg 180deg, #facc15 180deg 200deg, transparent 200deg 220deg, #facc15 220deg 240deg, transparent 240deg 260deg, #facc15 260deg 280deg, transparent 280deg 300deg, #facc15 300deg 320deg, transparent 320deg 340deg, #facc15 340deg 360deg)',
                maskImage: 'radial-gradient(circle, black 25%, transparent 72%)',
                WebkitMaskImage: 'radial-gradient(circle, black 25%, transparent 72%)',
              }}
            />
            <motion.div
              animate={prefersReducedMotion ? undefined : { rotate: [-5, 5, -5], scale: [1, 1.08, 1] }}
              transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
              className="relative z-10 inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-[linear-gradient(180deg,#fef08a,#eab308)] border-2 border-white/50 text-slate-950 shadow-[0_8px_28px_rgba(250,204,21,0.45)]"
            >
              <Crown className="w-8 h-8 fill-current" aria-hidden="true" />
            </motion.div>
          </div>
          <h1 className="heading-gradient text-3xl sm:text-5xl font-black tracking-tight uppercase">
            {winnerText}
          </h1>
        </div>

        {/* Live Gravity Victory & Knockdown Arena */}
        <TugOfWarArena
          compact
          ropePosition={ropePosition}
          matchResult={matchResult}
          team1Name={p1.name || 'Player 1'}
          team2Name={p2.name || 'Player 2'}
          team1Pullers={
            team1Pullers && team1Pullers.length > 0
              ? team1Pullers
              : [{ id: 'p1', name: p1.name || 'Player 1', emoji: p1.emoji }]
          }
          team2Pullers={
            team2Pullers && team2Pullers.length > 0
              ? team2Pullers
              : [{ id: 'p2', name: p2.name || 'Player 2', emoji: p2.emoji }]
          }
        />

        {/* Unified Scoreboard Grid — sits directly on main panel surface */}
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-4 sm:gap-8 py-2">
          {/* Player 1 Stats */}
          <div className="flex flex-col items-center gap-4">
            <div className="flex flex-col items-center gap-1">
              <span className="text-3xl leading-none" aria-hidden="true">
                {p1.emoji}
              </span>
              <h3 className="font-subheading text-lg font-semibold text-[var(--accent-light)] truncate max-w-[140px]">
                {p1.name || 'Player 1'}
              </h3>
            </div>
            <div className="flex items-center gap-5">
              <Tooltip content="Correct">
                <span
                  className="inline-flex items-center gap-1.5 text-xl font-bold text-[#86efac]"
                  aria-label={`Correct: ${p1Stats.correct}`}
                >
                  <Check className="w-5 h-5" aria-hidden="true" />
                  <RollingNumber value={p1Stats.correct} />
                </span>
              </Tooltip>
              <Tooltip content="Wrong">
                <span
                  className="inline-flex items-center gap-1.5 text-xl font-bold text-[#fca5a5]"
                  aria-label={`Wrong: ${p1Stats.wrong}`}
                >
                  <X className="w-5 h-5" aria-hidden="true" />
                  <RollingNumber value={p1Stats.wrong} />
                </span>
              </Tooltip>
            </div>
          </div>

          {/* VS Divider */}
          <span className="font-heading text-lg font-bold text-[var(--text-muted)] opacity-70">
            VS
          </span>

          {/* Player 2 Stats */}
          <div className="flex flex-col items-center gap-4">
            <div className="flex flex-col items-center gap-1">
              <span className="text-3xl leading-none" aria-hidden="true">
                {p2.emoji}
              </span>
              <h3 className="font-subheading text-lg font-semibold text-[var(--accent-light)] truncate max-w-[140px]">
                {p2.name || 'Player 2'}
              </h3>
            </div>
            <div className="flex items-center gap-5">
              <Tooltip content="Correct">
                <span
                  className="inline-flex items-center gap-1.5 text-xl font-bold text-[#86efac]"
                  aria-label={`Correct: ${p2Stats.correct}`}
                >
                  <Check className="w-5 h-5" aria-hidden="true" />
                  <RollingNumber value={p2Stats.correct} />
                </span>
              </Tooltip>
              <Tooltip content="Wrong">
                <span
                  className="inline-flex items-center gap-1.5 text-xl font-bold text-[#fca5a5]"
                  aria-label={`Wrong: ${p2Stats.wrong}`}
                >
                  <X className="w-5 h-5" aria-hidden="true" />
                  <RollingNumber value={p2Stats.wrong} />
                </span>
              </Tooltip>
            </div>
          </div>
        </div>

        {/* Replay CTA */}
        <div className="flex justify-center">
          <TactileButton
            variant="primary"
            onClick={onReplay}
            className="px-10 py-3.5 text-lg"
          >
            <RotateCcw className="w-5 h-5" />
            <span>Replay</span>
          </TactileButton>
        </div>
      </motion.section>

      {/* Progressive Disclosure Feedback Drawer (350ms ease-out expansion) */}
      <section className="unified-panel w-full max-w-2xl px-6 py-4">
        <button
          type="button"
          onClick={() => {
            onPlayClick();
            setFeedbackOpen((prev) => !prev);
          }}
          aria-expanded={feedbackOpen}
          className="w-full flex items-center justify-between gap-2 text-left py-1 text-[var(--text-muted)] hover:text-[var(--text-bright)] transition-colors"
        >
          <span className="inline-flex items-center gap-2 font-subheading text-base font-medium">
            <MessageSquare className="w-4 h-4 text-[var(--accent-main)]" aria-hidden="true" />
            Feedback
          </span>
          <motion.span
            animate={{ rotate: feedbackOpen ? 180 : 0 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
          >
            <ChevronDown className="w-4 h-4" />
          </motion.span>
        </button>

        <ExpandableCard isOpen={feedbackOpen}>
          <form onSubmit={handleSubmit} className="pt-4 flex flex-col items-center gap-4">
            <div className="flex items-center gap-2" role="radiogroup" aria-label="Star rating">
              {[1, 2, 3, 4, 5].map((starVal) => (
                <TactileButton
                  key={starVal}
                  variant="subtle"
                  onClick={() => {
                    onPlayClick();
                    setRating(starVal);
                  }}
                  aria-label={`Rate ${starVal} out of 5`}
                  aria-checked={rating === starVal}
                  role="radio"
                  className="p-2 border-0 bg-transparent hover:bg-transparent"
                >
                  <Star
                    className={`w-6 h-6 transition-colors ${
                      starVal <= rating
                        ? 'fill-amber-300 text-amber-300'
                        : 'text-[var(--text-muted)]/40'
                    }`}
                  />
                </TactileButton>
              ))}
            </div>

            <textarea
              rows={3}
              required
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Write feedback..."
              aria-label="Feedback message"
              className="w-full resize-none"
            />

            <div className="flex items-center gap-3">
              <TactileButton
                type="submit"
                variant="secondary"
                disabled={submitting}
              >
                <Send className="w-4 h-4" />
                <span>{submitting ? 'Sending' : 'Submit'}</span>
              </TactileButton>

              {status === 'success' && (
                <span className="inline-flex items-center gap-1.5 text-sm font-medium text-[#86efac]">
                  <SuccessCheckmark size={20} label="Feedback sent" />
                  Sent
                </span>
              )}

              {status === 'error' && (
                <span className="text-sm text-[#fca5a5]">
                  Failed to send
                </span>
              )}
            </div>
          </form>
        </ExpandableCard>
      </section>
    </div>
  );
};
