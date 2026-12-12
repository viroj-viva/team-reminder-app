import { describe, expect, it } from 'vitest';
import { nextLogEntry, stepDurations } from '../stepTime';
import { log } from './fixtures';

const H = 3600_000;

describe('stepDurations', () => {
  const l = [
    log('in_progress', '2027-01-01T00:00:00Z'),
    log('waiting_abroad', '2027-01-01T02:00:00Z', 'in_progress'),
    log('in_progress', '2027-01-02T02:00:00Z', 'waiting_abroad'),
    log('done', '2027-01-02T03:00:00Z', 'in_progress'),
  ];
  it('working 3h, waiting 24h, total 27h', () => {
    expect(stepDurations(l, new Date('2027-02-01T00:00:00Z'))).toEqual({
      workingMs: 3 * H, waitingMs: 24 * H, totalMs: 27 * H,
    });
  });
  it('same result when the log arrives unsorted', () => {
    expect(stepDurations([...l].reverse(), new Date('2027-02-01T00:00:00Z'))).toEqual(
      stepDurations(l, new Date('2027-02-01T00:00:00Z')));
  });
  it('an open waiting step counts up to now', () => {
    const open = [log('in_progress', '2027-01-01T00:00:00Z'), log('waiting_abroad', '2027-01-01T02:00:00Z', 'in_progress')];
    expect(stepDurations(open, new Date('2027-01-01T12:00:00Z'))).toEqual({
      workingMs: 2 * H, waitingMs: 10 * H, totalMs: 12 * H,
    });
  });
  it('time before the step starts is not counted; empty log is zero', () => {
    expect(stepDurations([], new Date())).toEqual({ workingMs: 0, waitingMs: 0, totalMs: 0 });
    expect(stepDurations([log('not_started', '2027-01-01T00:00:00Z')], new Date('2027-01-05T00:00:00Z')).totalMs).toBe(0);
  });
  it('a log entry later than now never gives negative time', () => {
    const d = stepDurations([log('in_progress', '2027-01-02T00:00:00Z')], new Date('2027-01-01T00:00:00Z'));
    expect(d.workingMs).toBe(0);
    expect(d.totalMs).toBe(0);
  });
});

describe('nextLogEntry', () => {
  it('returns from/to when the status changes', () => {
    expect(nextLogEntry('in_progress', 'waiting_abroad')).toEqual({ from: 'in_progress', to: 'waiting_abroad' });
  });
  it('returns null when unchanged', () => {
    expect(nextLogEntry('done', 'done')).toBeNull();
  });
});
