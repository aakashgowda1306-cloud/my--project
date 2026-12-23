export const SLOTS = ['easy', 'medium', 'hard'] as const;
export type Slot = (typeof SLOTS)[number];

export const SCENES_LIST = [
  'building',
  'restaurant',
  'road',
  'launchpad',
  'bank',
  'delivery',
  'phone',
  'home',
] as const;
export type Scene = (typeof SCENES_LIST)[number];

export type PublicChallenge = {
  title: string;
  difficulty: Slot;
  scene: Scene;
  scenario: string;
  concepts: string[];
} & (
  | { format: 'arrange'; steps: { id: string; text: string }[] }
  | {
      format: 'pick';
      variant: 'rule' | 'bug' | 'predict';
      question: string;
      listing?: string[];
      options: { id: string; text: string }[];
    }
);

export type Answer = { order: string[] } | { choice: string };

export type SlotStatus = 'solved' | 'practised' | 'tried' | 'new';

export type MeSummary = {
  nickname: string | null;
  totalXp: number;
  streak: number;
  bestStreak: number;
};

export type TodayResponse = {
  date: string;
  secondsUntilRollover: number;
  day: number;
  rerun: boolean;
  challenges: { slot: Slot; title: string; difficulty: Slot; scene: Scene; status: SlotStatus }[];
  me: MeSummary | null;
};

export type DayResponse = {
  date: string;
  slot: Slot;
  practice: boolean;
  status: SlotStatus;
  challenge: PublicChallenge;
  solvedExplanation?: string;
};

export type CheckResponse = {
  correct: boolean;
  correctCount?: number;
  hint?: string;
  explanation?: string;
  xpAwarded: number;
  alreadySolved: boolean;
  practice: boolean;
  playerToken?: string;
  streak?: number;
};

export type NicknameResponse = { nickname: string };

export type BoardName = 'today' | 'week' | 'streaks';

export type LeaderboardResponse = {
  board: BoardName;
  rows: { rank: number; nickname: string; value: number }[];
  me: { rank: number; nickname: string; value: number } | null;
};

export type ArchiveDay = {
  date: string;
  day: number;
  rerun: boolean;
  challenges: { slot: Slot; title: string; scene: Scene; status: SlotStatus }[];
};

export type ArchiveResponse = { days: ArchiveDay[] };
