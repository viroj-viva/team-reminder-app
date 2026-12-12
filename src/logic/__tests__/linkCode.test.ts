import { describe, expect, it } from 'vitest';
import { generateLinkCode, LINK_TTL_MS } from '../linkCode';

describe('link code', () => {
  it('is valid for 60 minutes, longer than the 15-minute worker poll', () => {
    expect(LINK_TTL_MS).toBe(60 * 60_000);
  });
  it('is 8 characters from the unambiguous alphabet', () => {
    expect(generateLinkCode(Math.random)).toMatch(/^[A-HJ-NP-Z2-9]{8}$/);
  });
  it('is built from the random source, covering both ends of the alphabet', () => {
    expect(generateLinkCode(() => 0)).toBe('AAAAAAAA');
    expect(generateLinkCode(() => 0.999999)).toBe('99999999');
  });
});
