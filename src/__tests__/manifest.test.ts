import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const manifest = JSON.parse(readFileSync('public/manifest.webmanifest', 'utf8'));

describe('manifest', () => {
  it('is a standalone Thai app', () => {
    expect(manifest.display).toBe('standalone');
    expect(manifest.lang).toBe('th');
  });
  it('has 192 and 512 icons', () => {
    const sizes = manifest.icons.map((i: { sizes: string }) => i.sizes);
    expect(sizes).toContain('192x192');
    expect(sizes).toContain('512x512');
  });
});
