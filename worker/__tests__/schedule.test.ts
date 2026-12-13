import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { queryReads, READS_BUDGET_PER_RUN, RUNS_PER_DAY } from '../safe';

// Expand the simple cron forms we use (*, N, A-B, */S) into the set of values for one field.
const field = (f: string, min: number, max: number): number[] => {
  const out = new Set<number>();
  for (const part of f.split(',')) {
    const [range, step] = part.split('/');
    const [a, b] = range === '*' ? [min, max] : range.includes('-') ? range.split('-').map(Number) : [Number(range), Number(range)];
    for (let v = a; v <= b; v += step ? Number(step) : 1) out.add(v);
  }
  return [...out];
};

const crons = [...readFileSync('.github/workflows/reminders.yml', 'utf8').matchAll(/- cron: '([^']+)'/g)].map((m) => m[1]);
const bangkokTimes = crons.flatMap((c) => {
  const [min, hour] = c.split(' ');
  return field(hour, 0, 23).flatMap((h) => field(min, 0, 59).map((m) => ((h + 7) % 24) * 60 + m));
}).sort((a, b) => a - b);

describe('reminder schedule', () => {
  it('runs only between 08:00 and 18:00 Bangkok time, inclusive, every 30 minutes', () => {
    expect(bangkokTimes[0]).toBe(8 * 60);
    expect(bangkokTimes.at(-1)).toBe(18 * 60);
    for (let i = 1; i < bangkokTimes.length; i++) expect(bangkokTimes[i] - bangkokTimes[i - 1]).toBe(30);
  });
  it('runs Monday to Friday only (UTC and Bangkok are the same calendar day for these hours)', () => {
    expect(crons.length).toBeGreaterThan(0);
    for (const c of crons) expect(c.split(' ')[4]).toBe('1-5');
  });
  it('matches the run count the read budget assumes', () => {
    expect(bangkokTimes.length).toBe(RUNS_PER_DAY);
    expect(RUNS_PER_DAY).toBe(21);
  });
});

describe('read budget', () => {
  it('splits the 50,000 free reads a day across the runs', () => {
    expect(READS_BUDGET_PER_RUN).toBe(Math.floor(50_000 / 21));
  });
  it('an empty query still costs one read', () => {
    expect(queryReads(0)).toBe(1);
    expect(queryReads(7)).toBe(7);
  });
});
