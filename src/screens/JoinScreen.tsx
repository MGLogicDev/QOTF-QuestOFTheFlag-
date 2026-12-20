import React, { useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowLeft, Hash, LogIn, Smile, User, Users } from 'lucide-react';
import { TactileButton } from '../components/motion/TactileButton';
import { AVATAR_EMOJIS_P1 } from '../data/constants';
import type { TeamSide } from '../types/game';

interface JoinScreenProps {
  initialPin?: string;
  errorMessage: string | null;
  onJoin: (
    pin: string,
    name: string,
    emoji: string,
    preferredTeam: TeamSide | 'auto',
  ) => void;
  onBack: () => void;
}

export const JoinScreen: React.FC<JoinScreenProps> = ({
  initialPin = '',
  errorMessage,
  onJoin,
  onBack,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const [step, setStep] = useState<'pin' | 'profile'>(
    initialPin.length === 6 ? 'profile' : 'pin',
  );
  const [pin, setPin] = useState(initialPin.replace(/\D/g, '').slice(0, 6));
  const [name, setName] = useState('');
  const [emoji, setEmoji] = useState('🦊');
  const [team, setTeam] = useState<TeamSide | 'auto'>('auto');

  const handlePinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (pin.trim().length < 6) return;
    setStep('profile');
  };

  const handleProfileSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onJoin(pin.trim(), name.trim(), emoji, team);
  };

  return (
    <div className="flex flex-col flex-1 items-center justify-center w-full py-10 px-4">
      <motion.section
        initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 18, scale: 0.98 }}
        animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
        className="unified-panel w-full max-w-md p-7 sm:p-9 flex flex-col gap-7"
      >
        {/* Top Bar */}
        <div className="flex items-center justify-between">
          <TactileButton
            variant="subtle"
            onClick={() => {
              if (step === 'profile') setStep('pin');
              else onBack();
            }}
            aria-label="Back"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{step === 'profile' ? 'PIN' : 'Home'}</span>
          </TactileButton>
          <h2 className="font-heading text-2xl font-bold text-[var(--accent-light)]">
            Join
          </h2>
          <div className="w-16" aria-hidden="true" />
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="rounded-control bg-red-500/20 border border-red-400/40 px-4 py-3 text-sm text-red-200 text-center"
          >
            {errorMessage}
          </div>
        )}

        {step === 'pin' ? (
          <form onSubmit={handlePinSubmit} className="flex flex-col gap-5">
            <label className="flex flex-col gap-2">
              <span className="inline-flex items-center justify-center gap-1.5 text-sm text-[var(--text-muted)]">
                <Hash className="w-4 h-4" aria-hidden="true" />
                Game PIN
              </span>
              <input
                type="text"
                inputMode="numeric"
                autoFocus
                maxLength={6}
                placeholder="000000"
                value={pin}
                onChange={(e) =>
                  setPin(e.target.value.replace(/\D/g, '').slice(0, 6))
                }
                className="text-center font-heading text-3xl font-black tracking-[0.25em] py-4"
              />
            </label>

            <TactileButton
              type="submit"
              variant="primary"
              disabled={pin.length < 6}
              className="w-full py-3.5 text-lg"
            >
              <LogIn className="w-5 h-5" />
              <span>Enter</span>
            </TactileButton>
          </form>
        ) : (
          <form onSubmit={handleProfileSubmit} className="flex flex-col gap-5">
            <div className="text-center text-xs tracking-widest uppercase text-[var(--text-muted)]">
              PIN {pin.slice(0, 3)} {pin.slice(3)}
            </div>

            <label className="flex flex-col gap-1.5">
              <span className="inline-flex items-center gap-1.5 text-sm text-[var(--text-muted)]">
                <User className="w-4 h-4" aria-hidden="true" />
                Nickname
              </span>
              <input
                type="text"
                autoFocus
                maxLength={18}
                required
                placeholder="Your name..."
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </label>

            <div className="grid grid-cols-2 gap-4">
              <label className="flex flex-col gap-1.5">
                <span className="inline-flex items-center gap-1.5 text-sm text-[var(--text-muted)]">
                  <Smile className="w-4 h-4" aria-hidden="true" />
                  Avatar
                </span>
                <select
                  value={emoji}
                  onChange={(e) => setEmoji(e.target.value)}
                >
                  {AVATAR_EMOJIS_P1.map((em) => (
                    <option key={em} value={em}>
                      {em}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="inline-flex items-center gap-1.5 text-sm text-[var(--text-muted)]">
                  <Users className="w-4 h-4" aria-hidden="true" />
                  Team
                </span>
                <select
                  value={String(team)}
                  onChange={(e) => {
                    const v = e.target.value;
                    setTeam(v === 'auto' ? 'auto' : (Number(v) as TeamSide));
                  }}
                >
                  <option value="auto">Auto</option>
                  <option value="1">Team 1 (Left)</option>
                  <option value="2">Team 2 (Right)</option>
                </select>
              </label>
            </div>

            <TactileButton
              type="submit"
              variant="primary"
              disabled={!name.trim()}
              className="w-full py-3.5 text-lg mt-1"
            >
              <LogIn className="w-5 h-5" />
              <span>Join</span>
            </TactileButton>
          </form>
        )}
      </motion.section>
    </div>
  );
};
