export type ThemeId = 'neon-stadium' | 'solar-fiesta' | 'cyber-jungle';

export interface ThemeDefinition {
  id: ThemeId;
  name: string;
}

export type KeySetKey =
  | 'num_1234'
  | 'num_5678'
  | 'wasd'
  | 'numpad_1234'
  | 'numpad_5678';

export interface KeySetDefinition {
  label: string;
  shortLabel: string;
  badges: [string, string, string, string];
  mapping: Record<string, number>;
  isNumpad: boolean;
}

export type ScreenId =
  | 'home'
  | 'setup-player'
  | 'setup-questions'
  | 'setup-ready'
  | 'ready'
  | 'game'
  | 'summary'
  | 'host-lobby'
  | 'host-game'
  | 'join'
  | 'player-controller';

export type ReadyAnimationType = 'bounce' | 'spin' | 'pulse' | 'none';

export interface PlayerConfig {
  name: string;
  emoji: string;
  keySet: KeySetKey;
}

export interface QuestionDraft {
  id: string;
  text: string;
  options: [string, string, string, string];
  correct: number;
}

export interface CategoryDraft {
  id: string;
  name: string;
  questions: QuestionDraft[];
}

export interface ActiveQuestion {
  id: string;
  category: string;
  text: string;
  options: [string, string, string, string];
  correct: number;
}

export interface MatchSettings {
  questionTimeLimit: number;
  readyTimeLimit: number;
  readyAnimation: ReadyAnimationType;
  bgmTrack: string;
  bgmVolume: number;
}

export interface PlayerStats {
  correct: number;
  wrong: number;
}

export interface BgmTrackOption {
  label: string;
  value: string;
}

/* ===== Kahoot-Style Room Multiplayer Types ===== */

export type TeamSide = 1 | 2;

export interface RoomPlayer {
  id: string;
  name: string;
  emoji: string;
  team: TeamSide;
  score: number;
  correct: number;
  wrong: number;
  streak: number;
  lastAnswerIdx: number | null;
  lastAnswerCorrect: boolean | null;
  lastPointsEarned: number;
}

export type RoomPhase = 'lobby' | 'ready' | 'question' | 'reveal' | 'summary';

export interface RoomStateSnapshot {
  pin: string;
  phase: RoomPhase;
  theme: ThemeId;
  roundNumber: number;
  totalQuestions: number;
  readyCount: number;
  timeLeft: number;
  ropePosition: number;
  lastImpulse: {
    id: number;
    delta: number;
    side: TeamSide | 0;
  };
  currentQuestion: {
    id: string;
    category: string;
    text: string;
    options: [string, string, string, string];
    correct?: number; // Only included during 'reveal'
  } | null;
  players: RoomPlayer[];
  team1Name: string;
  team2Name: string;
  winnerText: string;
}
