import type {
  BgmTrackOption,
  CategoryDraft,
  KeySetDefinition,
  KeySetKey,
  ThemeDefinition,
} from '../types/game';

export const THEMES: ThemeDefinition[] = [
  { id: 'neon-stadium', name: 'Neon Stadium' },
  { id: 'solar-fiesta', name: 'Solar Fiesta' },
  { id: 'cyber-jungle', name: 'Cyber Jungle' },
];

export const KEY_SETS: Record<KeySetKey, KeySetDefinition> = {
  num_1234: {
    label: '1, 2, 3, 4 (Top Row)',
    shortLabel: '1–4',
    badges: ['1', '2', '3', '4'],
    mapping: { '1': 0, '2': 1, '3': 2, '4': 3 },
    isNumpad: false,
  },
  num_5678: {
    label: '5, 6, 7, 8 (Top Row)',
    shortLabel: '5–8',
    badges: ['5', '6', '7', '8'],
    mapping: { '5': 0, '6': 1, '7': 2, '8': 3 },
    isNumpad: false,
  },
  wasd: {
    label: 'W, A, S, D',
    shortLabel: 'WASD',
    badges: ['W', 'A', 'S', 'D'],
    mapping: { w: 0, a: 1, s: 2, d: 3 },
    isNumpad: false,
  },
  numpad_1234: {
    label: 'Numpad 1, 2, 3, 4',
    shortLabel: 'Num 1–4',
    badges: ['N1', 'N2', 'N3', 'N4'],
    mapping: { '1': 0, '2': 1, '3': 2, '4': 3 },
    isNumpad: true,
  },
  numpad_5678: {
    label: 'Numpad 5, 6, 7, 8',
    shortLabel: 'Num 5–8',
    badges: ['N5', 'N6', 'N7', 'N8'],
    mapping: { '5': 0, '6': 1, '7': 2, '8': 3 },
    isNumpad: true,
  },
};

export const AVATAR_EMOJIS_P1: string[] = [
  '💪', '😄', '🏋️‍♀️', '🧑‍🚀', '🦊', '🐼', '🐵', '🐯', '🧙‍♂️', '⚔️',
  '🦁', '🐱', '🐶', '🦄', '🐲', '🦖', '🤖', '👽️', '👻', '💀',
  '👑', '⚡', '🔥', '💧', '🍕', '🍔', '🚀', '🎯', '🏆', '💎',
];

export const AVATAR_EMOJIS_P2: string[] = [
  '💪', '😄', '🏋️‍♀️', '🧑‍🚀', '🦊', '🐼', '🐵', '🐯', '🧝‍♀️', '🛡️',
  '🦁', '🐱', '🐶', '🦄', '🐲', '🦖', '🤖', '👽️', '👻', '💀',
  '👑', '⚡', '🔥', '💧', '🍕', '🍔', '🚀', '🎯', '🏆', '💎',
];

export const BGM_TRACKS: BgmTrackOption[] = [
  { label: 'Track 1', value: '/backgroundMusic/Monkeys-Spinning-Monkeys(chosic.com).mp3' },
  { label: 'Track 2', value: '/backgroundMusic/PerituneMaterial_EpicBattle_J(chosic.com).mp3' },
  { label: 'Track 3', value: '/backgroundMusic/Pixel-Peeker-Polka-faster(chosic.com).mp3' },
  { label: 'Track 4', value: '/backgroundMusic/Sakura-Girl-Cat-Walk-chosic.com_.mp3' },
  { label: 'Track 5', value: '/backgroundMusic/Sakura-Girl-Daisy-chosic.com_.mp3' },
  { label: 'Track 6', value: '/backgroundMusic/Sakura-Girl-I-like-you-chosic.com_.mp3' },
  { label: 'Track 7', value: '/backgroundMusic/Sakura-Girl-Yay-chosic.com_.mp3' },
  { label: 'None', value: 'none' },
];

export function createId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function createEmptyQuestion() {
  return {
    id: createId(),
    text: '',
    options: ['', '', '', ''] as [string, string, string, string],
    correct: 0,
  };
}

export function createDefaultCategories(count = 1): CategoryDraft[] {
  return Array.from({ length: count }, (_, i) => ({
    id: createId(),
    name: `Category ${i + 1}`,
    questions: [createEmptyQuestion()],
  }));
}

export function createSampleCategories(): CategoryDraft[] {
  return [
    {
      id: createId(),
      name: 'World Wonders',
      questions: [
        {
          id: createId(),
          text: 'Which ocean is the deepest on Earth?',
          options: ['Atlantic Ocean', 'Pacific Ocean', 'Indian Ocean', 'Arctic Ocean'],
          correct: 1,
        },
        {
          id: createId(),
          text: 'Which country is home to Mount Fuji?',
          options: ['South Korea', 'China', 'Japan', 'Thailand'],
          correct: 2,
        },
      ],
    },
    {
      id: createId(),
      name: 'Quick Science',
      questions: [
        {
          id: createId(),
          text: 'What planet is known as the Red Planet?',
          options: ['Venus', 'Mars', 'Jupiter', 'Saturn'],
          correct: 1,
        },
      ],
    },
  ];
}
