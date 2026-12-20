import React, { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  ArrowLeft,
  Copy,
  Link2,
  ListChecks,
  Play,
  SlidersHorizontal,
  Users,
  Wand2,
} from 'lucide-react';
import { RollingNumber } from '../components/motion/RollingNumber';
import { SuccessCheckmark } from '../components/motion/SuccessCheckmark';
import { TactileButton } from '../components/motion/TactileButton';
import { Tooltip } from '../components/motion/Tooltip';
import type { RoomPlayer, ScreenId } from '../types/game';

interface HostLobbyScreenProps {
  pin: string;
  players: RoomPlayer[];
  team1Name: string;
  team2Name: string;
  questionCount: number;
  onStartMatch: () => void;
  onLoadSamples: () => void;
  onNavigate: (screen: ScreenId) => void;
  onCloseRoom: () => void;
}

export const HostLobbyScreen: React.FC<HostLobbyScreenProps> = ({
  pin,
  players,
  team1Name,
  team2Name,
  questionCount,
  onStartMatch,
  onLoadSamples,
  onNavigate,
  onCloseRoom,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const [copiedPin, setCopiedPin] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const formattedPin = `${pin.slice(0, 3)} ${pin.slice(3)}`;
  const team1Players = players.filter((p) => p.team === 1);
  const team2Players = players.filter((p) => p.team === 2);

  const copyText = async (text: string, which: 'pin' | 'link') => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Clipboard API unavailable
    }
    if (which === 'pin') {
      setCopiedPin(true);
      setTimeout(() => setCopiedPin(false), 1400);
    } else {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 1400);
    }
  };

  const joinUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}?pin=${pin}`
      : `?pin=${pin}`;

  return (
    <div className="flex flex-col flex-1 items-center justify-center w-full py-6 px-4">
      <motion.section
        initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 16 }}
        animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
        className="unified-panel w-full max-w-4xl p-6 sm:p-10 flex flex-col gap-8"
      >
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <TactileButton
            variant="subtle"
            onClick={onCloseRoom}
            aria-label="Close room and return home"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Home</span>
          </TactileButton>

          <div className="inline-flex items-center gap-2 text-sm text-[var(--text-muted)]">
            <Users className="w-4 h-4 text-[var(--accent-main)]" />
            <RollingNumber
              value={players.length}
              className="font-bold text-[var(--text-bright)]"
            />
          </div>

          <div className="flex items-center gap-2">
            <Tooltip content="Questions">
              <TactileButton
                variant="icon"
                onClick={() => onNavigate('setup-questions')}
                aria-label="Edit questions"
              >
                <ListChecks className="w-4 h-4" />
              </TactileButton>
            </Tooltip>
            <Tooltip content="Settings" align="right">
              <TactileButton
                variant="icon"
                onClick={() => onNavigate('setup-ready')}
                aria-label="Match settings"
              >
                <SlidersHorizontal className="w-4 h-4" />
              </TactileButton>
            </Tooltip>
          </div>
        </div>

        {/* Game PIN Hero Block */}
        <div className="flex flex-col items-center text-center gap-4 py-2">
          <span className="text-xs sm:text-sm uppercase tracking-[0.22em] font-subheading font-bold text-[var(--accent-mid)]">
            Game PIN
          </span>

          <div className="flex flex-wrap items-center justify-center gap-3">
            <span
              className="font-heading text-5xl sm:text-7xl font-black tracking-[0.16em] text-[var(--accent-light)] drop-shadow-[0_4px_0_rgba(0,0,0,0.45)] select-all"
              aria-label={`Game PIN ${pin}`}
            >
              {formattedPin}
            </span>

            <Tooltip content={copiedPin ? 'Copied' : 'Copy PIN'}>
              <TactileButton
                variant="icon"
                onClick={() => void copyText(pin, 'pin')}
                aria-label="Copy Game PIN"
              >
                {copiedPin ? (
                  <SuccessCheckmark size={18} label="Copied" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
              </TactileButton>
            </Tooltip>

            <Tooltip content={copiedLink ? 'Link copied' : 'Copy invite link'} align="right">
              <TactileButton
                variant="icon"
                onClick={() => void copyText(joinUrl, 'link')}
                aria-label="Copy invite link"
              >
                {copiedLink ? (
                  <SuccessCheckmark size={18} label="Copied" />
                ) : (
                  <Link2 className="w-4 h-4" />
                )}
              </TactileButton>
            </Tooltip>
          </div>

          <span className="text-xs sm:text-sm text-[var(--text-muted)]">
            Join at{' '}
            <strong className="text-[var(--text-bright)] font-semibold">
              {typeof window !== 'undefined' ? window.location.host : ''}
            </strong>{' '}
            or share the invite link
          </span>
        </div>

        {/* Live Team Roster */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 pt-4 border-t border-[var(--border-subtle)]">
          {[
            { name: team1Name, list: team1Players, dot: 'bg-sky-400', text: 'text-sky-300' },
            { name: team2Name, list: team2Players, dot: 'bg-rose-400', text: 'text-rose-300' },
          ].map((team) => (
            <div key={team.name} className="flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <span
                  className={`inline-flex items-center gap-2 font-subheading text-lg font-bold ${team.text}`}
                >
                  <span className={`w-2.5 h-2.5 rounded-full ${team.dot}`} />
                  {team.name}
                </span>
                <RollingNumber
                  value={team.list.length}
                  className="text-sm font-bold text-[var(--text-muted)]"
                />
              </div>

              {team.list.length === 0 ? (
                <p className="text-sm text-[var(--text-muted)]/70 py-4">
                  Waiting for players...
                </p>
              ) : (
                <div className="flex flex-wrap gap-2.5">
                  <AnimatePresence>
                    {team.list.map((p) => (
                      <motion.span
                        key={p.id}
                        initial={
                          prefersReducedMotion
                            ? { opacity: 0 }
                            : { opacity: 0, scale: 0.75, y: 8 }
                        }
                        animate={
                          prefersReducedMotion
                            ? { opacity: 1 }
                            : { opacity: 1, scale: 1, y: 0 }
                        }
                        exit={{ opacity: 0, scale: 0.75 }}
                        transition={{ type: 'spring', stiffness: 420, damping: 24 }}
                        className="inline-flex items-center gap-2 rounded-control bg-[var(--surface-elevated)] border-2 border-[var(--border-subtle)] px-3.5 py-2 text-sm font-semibold text-[var(--text-bright)] shadow-sm"
                      >
                        <span className="text-lg leading-none" aria-hidden="true">
                          {p.emoji}
                        </span>
                        <span>{p.name}</span>
                      </motion.span>
                    ))}
                  </AnimatePresence>
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Footer Controls */}
        <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
          <div className="flex items-center gap-3 text-sm text-[var(--text-muted)]">
            <span>
              <strong className="text-[var(--text-bright)]">{questionCount}</strong>{' '}
              {questionCount === 1 ? 'question' : 'questions'}
            </span>
            {questionCount === 0 && (
              <TactileButton
                variant="subtle"
                onClick={onLoadSamples}
                className="py-1.5 px-3 text-xs"
              >
                <Wand2 className="w-3.5 h-3.5" />
                <span>Load Sample</span>
              </TactileButton>
            )}
          </div>

          <TactileButton
            variant="primary"
            onClick={onStartMatch}
            disabled={players.length === 0 || questionCount === 0}
            className="px-9 py-3 text-lg"
          >
            <Play className="w-5 h-5 fill-current" />
            <span>Start Match</span>
          </TactileButton>
        </div>
      </motion.section>
    </div>
  );
};
