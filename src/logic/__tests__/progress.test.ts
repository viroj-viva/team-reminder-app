import { describe, expect, it } from 'vitest';
import { calcProgress, projectStatus } from '../progress';
import { project, step } from './fixtures';

const steps = (statuses: Array<'done' | 'in_progress'>) =>
  statuses.map((status, i) => step({ id: `s${i}`, status }));

describe('calcProgress', () => {
  it('3 of 5 done is 60', () => {
    expect(calcProgress(steps(['done', 'done', 'done', 'in_progress', 'in_progress']))).toBe(60);
  });
  it('no steps is 0, not NaN', () => {
    expect(calcProgress([])).toBe(0);
  });
  it('rounds to a whole number', () => {
    expect(calcProgress(steps(['done', 'in_progress', 'in_progress']))).toBe(33);
  });
});

describe('projectStatus', () => {
  const p = project(); // due 2027-01-01 23:30 Bangkok
  it('all steps done is done', () => {
    expect(projectStatus(p, steps(['done', 'done']), new Date('2027-02-01T00:00:00Z'))).toBe('done');
  });
  it('not done and past due is late', () => {
    expect(projectStatus(p, steps(['done', 'in_progress']), new Date('2027-01-02T00:00:00Z'))).toBe('late');
  });
  it('not done and before due is on_track', () => {
    expect(projectStatus(p, steps(['done', 'in_progress']), new Date('2026-12-25T00:00:00Z'))).toBe('on_track');
  });
  it('no steps is never done', () => {
    expect(projectStatus(p, [], new Date('2026-12-25T00:00:00Z'))).toBe('on_track');
  });
});
