import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowLeft, Keyboard, Smile, User } from 'lucide-react';
import { TactileButton } from '../components/motion/TactileButton';
import {
  AVATAR_EMOJIS_P1,
  AVATAR_EMOJIS_P2,
  KEY_SETS,
} from '../data/constants';
import type { KeySetKey, PlayerConfig } from '../types/game';

interface PlayerSetupScreenProps {
  p1: PlayerConfig;
  p2: PlayerConfig;
  onChangeP1: (next: PlayerConfig) => void;
  onChangeP2: (next: PlayerConfig) => void;
  onBack: () => void;
}

const KEY_SET_KEYS = Object.keys(KEY_SETS) as KeySetKey[];

export const PlayerSetupScreen: React.FC<PlayerSetupScreenProps> = ({
  p1,
  p2,
  onChangeP1,
  onChangeP2,
  onBack,
}) => {
  const prefersReducedMotion = useReducedMotion();

  return (
    <div className="flex flex-col flex-1 items-center justify-center w-full py-8 px-4">
      <motion.section
        initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 16 }}
        animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
        className="unified-panel w-full max-w-3xl p-6 sm:p-10 flex flex-col gap-8"
      >
        {/* Top Bar */}
        <div className="flex items-center justify-between gap-4">
          <TactileButton variant="subtle" onClick={onBack} aria-label="Back to Home">
            <ArrowLeft className="w-4 h-4" />
            <span>Home</span>
          </TactileButton>
          <h2 className="font-heading text-2xl sm:text-3xl font-bold text-[var(--accent-light)] tracking-wide">
            Players
          </h2>
          <div className="w-20" aria-hidden="true" />
        </div>

        {/* Unified Two-Column Surface (Proximity grouping, no nested boxes) */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-10 md:gap-12">
          {/* Player 1 */}
          <div className="flex flex-col gap-5">
            <div className="flex items-center gap-3">
              <span className="text-3xl leading-none" aria-hidden="true">
                {p1.emoji}
              </span>
              <h3 className="font-subheading text-xl font-semibold text-[var(--accent-light)]">
                Player 1
              </h3>
            </div>

            <label className="flex flex-col gap-1.5">
              <span className="inline-flex items-center gap-1.5 text-sm font-normal text-[var(--text-muted)]">
                <User className="w-4 h-4" aria-hidden="true" />
                Name
              </span>
              <input
                type="text"
                value={p1.name}
                placeholder="Player 1"
                onChange={(e) => onChangeP1({ ...p1, name: e.target.value })}
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="inline-flex items-center gap-1.5 text-sm font-normal text-[var(--text-muted)]">
                <Smile className="w-4 h-4" aria-hidden="true" />
                Avatar
              </span>
              <select
                value={p1.emoji}
                onChange={(e) => onChangeP1({ ...p1, emoji: e.target.value })}
              >
                {AVATAR_EMOJIS_P1.map((emoji) => (
                  <option key={emoji} value={emoji}>
                    {emoji}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="inline-flex items-center gap-1.5 text-sm font-normal text-[var(--text-muted)]">
                <Keyboard className="w-4 h-4" aria-hidden="true" />
                Keys
              </span>
              <select
                value={p1.keySet}
                onChange={(e) =>
                  onChangeP1({ ...p1, keySet: e.target.value as KeySetKey })
                }
              >
                {KEY_SET_KEYS.map((key) => (
                  <option key={key} value={key} disabled={key === p2.keySet}>
                    {KEY_SETS[key].label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {/* Player 2 */}
          <div className="flex flex-col gap-5">
            <div className="flex items-center gap-3">
              <span className="text-3xl leading-none" aria-hidden="true">
                {p2.emoji}
              </span>
              <h3 className="font-subheading text-xl font-semibold text-[var(--accent-light)]">
                Player 2
              </h3>
            </div>

            <label className="flex flex-col gap-1.5">
              <span className="inline-flex items-center gap-1.5 text-sm font-normal text-[var(--text-muted)]">
                <User className="w-4 h-4" aria-hidden="true" />
                Name
              </span>
              <input
                type="text"
                value={p2.name}
                placeholder="Player 2"
                onChange={(e) => onChangeP2({ ...p2, name: e.target.value })}
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="inline-flex items-center gap-1.5 text-sm font-normal text-[var(--text-muted)]">
                <Smile className="w-4 h-4" aria-hidden="true" />
                Avatar
              </span>
              <select
                value={p2.emoji}
                onChange={(e) => onChangeP2({ ...p2, emoji: e.target.value })}
              >
                {AVATAR_EMOJIS_P2.map((emoji) => (
                  <option key={emoji} value={emoji}>
                    {emoji}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="inline-flex items-center gap-1.5 text-sm font-normal text-[var(--text-muted)]">
                <Keyboard className="w-4 h-4" aria-hidden="true" />
                Keys
              </span>
              <select
                value={p2.keySet}
                onChange={(e) =>
                  onChangeP2({ ...p2, keySet: e.target.value as KeySetKey })
                }
              >
                {KEY_SET_KEYS.map((key) => (
                  <option key={key} value={key} disabled={key === p1.keySet}>
                    {KEY_SETS[key].label}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>
      </motion.section>
    </div>
  );
};
