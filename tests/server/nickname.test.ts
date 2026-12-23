import { describe, expect, it } from 'vitest';
import { normalizeNickname, validateNickname } from '../../server/nickname.js';

describe('nickname', () => {
  it('trims', () => expect(normalizeNickname(' bob ')).toBe('bob'));
  it('rejects short and long', () => {
    expect(validateNickname('ab')).toBe('length');
    expect(validateNickname('a'.repeat(21))).toBe('length');
    expect(validateNickname('a'.repeat(20))).toBeNull();
  });
  it('rejects bad characters', () => {
    expect(validateNickname('bad name')).toBe('characters');
    expect(validateNickname('héllo')).toBe('characters');
  });
  it('accepts valid', () => expect(validateNickname('ok_name1')).toBeNull());
  it('blocks listed words inside, case-insensitively', () => {
    expect(validateNickname('xxFuckxx')).toBe('blocked');
    expect(validateNickname('the_SHIT')).toBe('blocked');
  });
});
