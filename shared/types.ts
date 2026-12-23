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
