import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('theme.css', () => {
  it('declares a dark color-scheme on :root so native date pickers and their icons are light on the dark background', () => {
    const css = readFileSync('src/theme.css', 'utf8');
    const root = css.match(/:root\s*\{([^}]*)\}/)?.[1] ?? '';
    expect(root).toMatch(/color-scheme\s*:\s*dark/);
  });
});
