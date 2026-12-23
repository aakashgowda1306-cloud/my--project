export type NicknameProblem = 'length' | 'characters' | 'blocked';

const BLOCKLIST = [
  'fuck', 'shit', 'bitch', 'asshole', 'cunt', 'dick', 'pussy', 'whore',
  'slut', 'nigger', 'nigga', 'faggot', 'retard', 'rape', 'nazi',
];

export function normalizeNickname(raw: string): string {
  return raw.trim();
}

/** Expects an already-normalized nickname. */
export function validateNickname(n: string): null | NicknameProblem {
  if (n.length < 3 || n.length > 20) return 'length';
  if (!/^[A-Za-z0-9_]+$/.test(n)) return 'characters';
  const lower = n.toLowerCase();
  if (BLOCKLIST.some((w) => lower.includes(w))) return 'blocked';
  return null;
}
