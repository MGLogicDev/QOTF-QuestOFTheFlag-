import React from 'react';
import { Flag, Palette, Volume2, VolumeX } from 'lucide-react';
import { TactileButton } from './motion/TactileButton';
import { Tooltip } from './motion/Tooltip';
import type { ThemeDefinition } from '../types/game';

interface GameTopBarProps {
  activeTheme: ThemeDefinition;
  isMuted: boolean;
  hostedPin: string | null;
  onCycleTheme: () => void;
  onToggleMute: () => void;
  onLogoClick: () => void;
}

export const GameTopBar: React.FC<GameTopBarProps> = ({
  activeTheme,
  isMuted,
  hostedPin,
  onCycleTheme,
  onToggleMute,
  onLogoClick,
}) => {
  return (
    <header className="relative z-30 w-full max-w-6xl mx-auto px-4 pt-4 pb-1 flex items-center justify-between gap-3">
      {/* Studio Brand Emblem */}
      <button
        type="button"
        onClick={onLogoClick}
        aria-label="Quest of the Flag Home"
        className="inline-flex items-center gap-2.5 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-main)] rounded-xl pr-2"
      >
        <span className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-[linear-gradient(180deg,var(--accent-light),var(--accent-strong))] text-[var(--text-on-accent)] border-2 border-white/40 shadow-[0_4px_14px_var(--shadow-glow)] transition-transform duration-200 group-hover:scale-105">
          <Flag className="w-4 h-4 fill-current" aria-hidden="true" />
        </span>
        <span className="hidden sm:inline-block font-heading font-black text-base tracking-wider uppercase text-[var(--text-bright)]">
          Quest of the Flag
        </span>
      </button>

      {/* Right Utility Controls */}
      <div className="flex items-center gap-2.5">
        {hostedPin && (
          <span className="hidden md:inline-flex items-center gap-1.5 rounded-xl bg-[var(--surface-elevated)] border border-[var(--border-strong)] px-3 py-1.5 text-xs font-subheading font-bold tracking-widest text-[var(--accent-light)]">
            PIN {hostedPin.slice(0, 3)} {hostedPin.slice(3)}
          </span>
        )}

        <Tooltip content="Switch arena theme" position="bottom" align="right">
          <TactileButton
            variant="secondary"
            onClick={onCycleTheme}
            aria-label={`Switch theme, current: ${activeTheme.name}`}
            className="text-xs sm:text-sm px-3 py-2"
          >
            <Palette className="w-4 h-4 text-[var(--accent-main)]" />
            <span>{activeTheme.name}</span>
          </TactileButton>
        </Tooltip>

        <Tooltip content={isMuted ? 'Unmute audio' : 'Mute audio'} position="bottom" align="right">
          <TactileButton
            variant="icon"
            onClick={onToggleMute}
            aria-label={isMuted ? 'Unmute audio' : 'Mute audio'}
            className="p-2"
          >
            {isMuted ? (
              <VolumeX className="w-4 h-4 text-rose-300" />
            ) : (
              <Volume2 className="w-4 h-4 text-[var(--accent-mid)]" />
            )}
          </TactileButton>
        </Tooltip>
      </div>
    </header>
  );
};
