import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  ArrowLeft,
  Hourglass,
  Music,
  Play,
  Sparkles,
  Square,
  Volume2,
} from 'lucide-react';
import { RollingNumber } from '../components/motion/RollingNumber';
import { TactileButton } from '../components/motion/TactileButton';
import { Tooltip } from '../components/motion/Tooltip';
import { BGM_TRACKS } from '../data/constants';
import type { MatchSettings, ReadyAnimationType } from '../types/game';

interface SettingsSetupScreenProps {
  settings: MatchSettings;
  isPreviewingBgm: boolean;
  onChangeSettings: (next: MatchSettings) => void;
  onTogglePreview: () => void;
  onBack: () => void;
}

export const SettingsSetupScreen: React.FC<SettingsSetupScreenProps> = ({
  settings,
  isPreviewingBgm,
  onChangeSettings,
  onTogglePreview,
  onBack,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const volumePercent = Math.round(settings.bgmVolume * 100);

  return (
    <div className="flex flex-col flex-1 items-center justify-center w-full py-8 px-4">
      <motion.section
        initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 16 }}
        animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
        className="unified-panel w-full max-w-2xl p-6 sm:p-10 flex flex-col gap-9"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-4">
          <TactileButton variant="subtle" onClick={onBack} aria-label="Back to Home">
            <ArrowLeft className="w-4 h-4" />
            <span>Home</span>
          </TactileButton>
          <h2 className="font-heading text-2xl sm:text-3xl font-bold text-[var(--accent-light)] tracking-wide">
            Match Settings
          </h2>
          <div className="w-20" aria-hidden="true" />
        </div>

        {/* Consolidated Group 1: Ready Countdown & Animation */}
        <div className="flex flex-col gap-5">
          <h3 className="font-subheading text-base font-semibold text-[var(--accent-mid)]">
            Countdown
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <label className="flex flex-col gap-1.5">
              <span className="inline-flex items-center gap-1.5 text-sm text-[var(--text-muted)]">
                <Hourglass className="w-4 h-4" aria-hidden="true" />
                Seconds
              </span>
              <input
                type="number"
                min={1}
                max={10}
                value={settings.readyTimeLimit}
                onChange={(e) =>
                  onChangeSettings({
                    ...settings,
                    readyTimeLimit: Math.min(10, Math.max(1, Number(e.target.value) || 1)),
                  })
                }
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="inline-flex items-center gap-1.5 text-sm text-[var(--text-muted)]">
                <Sparkles className="w-4 h-4" aria-hidden="true" />
                Animation
              </span>
              <select
                value={settings.readyAnimation}
                onChange={(e) =>
                  onChangeSettings({
                    ...settings,
                    readyAnimation: e.target.value as ReadyAnimationType,
                  })
                }
              >
                <option value="bounce">Bounce</option>
                <option value="spin">Spin</option>
                <option value="pulse">Pulse</option>
                <option value="none">None</option>
              </select>
            </label>
          </div>
        </div>

        {/* Consolidated Group 2: Audio */}
        <div className="flex flex-col gap-5">
          <h3 className="font-subheading text-base font-semibold text-[var(--accent-mid)]">
            Audio
          </h3>

          <div className="flex flex-col gap-5">
            <div className="flex flex-col gap-1.5">
              <span className="inline-flex items-center gap-1.5 text-sm text-[var(--text-muted)]">
                <Music className="w-4 h-4" aria-hidden="true" />
                Track
              </span>
              <div className="flex items-center gap-3">
                <select
                  aria-label="Background Music Track"
                  value={settings.bgmTrack}
                  onChange={(e) =>
                    onChangeSettings({ ...settings, bgmTrack: e.target.value })
                  }
                  className="flex-1 min-w-0"
                >
                  {BGM_TRACKS.map((track) => (
                    <option key={track.value} value={track.value}>
                      {track.label}
                    </option>
                  ))}
                </select>

                <Tooltip content={isPreviewingBgm ? 'Stop preview' : 'Preview music'}>
                  <TactileButton
                    variant="icon"
                    onClick={onTogglePreview}
                    disabled={settings.bgmTrack === 'none'}
                    aria-label={isPreviewingBgm ? 'Stop music preview' : 'Play music preview'}
                    className="h-[42px] w-[42px] shrink-0"
                  >
                    {isPreviewingBgm ? (
                      <Square className="w-4 h-4 fill-current" />
                    ) : (
                      <Play className="w-4 h-4 fill-current" />
                    )}
                  </TactileButton>
                </Tooltip>
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between text-sm text-[var(--text-muted)]">
                <span className="inline-flex items-center gap-1.5">
                  <Volume2 className="w-4 h-4" aria-hidden="true" />
                  Volume
                </span>
                <RollingNumber
                  value={volumePercent}
                  suffix="%"
                  className="font-semibold text-[var(--text-bright)]"
                />
              </div>
              <input
                type="range"
                aria-label="Background Music Volume"
                min={0}
                max={1}
                step={0.05}
                value={settings.bgmVolume}
                onChange={(e) =>
                  onChangeSettings({
                    ...settings,
                    bgmVolume: parseFloat(e.target.value),
                  })
                }
                className="range-accent w-full cursor-pointer px-0 border-0 bg-transparent"
              />
            </div>
          </div>
        </div>
      </motion.section>
    </div>
  );
};
