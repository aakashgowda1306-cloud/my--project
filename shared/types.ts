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
