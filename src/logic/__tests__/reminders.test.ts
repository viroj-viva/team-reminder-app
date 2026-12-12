import { describe, expect, it } from 'vitest';
import { dueReminders } from '../reminders';
import { project, step } from './fixtures';

const open = [step({ status: 'in_progress' })];
const kinds = (r: ReturnType<typeof dueReminders>) => r.map((x) => x.kind);
const assignedKey = 'p1:assigned:2026-12-20';
const sentAssigned = new Set([assignedKey]);

describe('dueReminders (project due 2027-01-01 23:30 Bangkok)', () => {
  it('new project, never reminded: assigned, once', () => {
    const now = new Date('2026-12-20T03:30:00Z');
    expect(kinds(dueReminders(project(), open, new Set(), now))).toEqual(['assigned']);
    expect(dueReminders(project(), open, sentAssigned, now)).toEqual([]);
  });
  it('day_before fires on the Bangkok date before due, at or after 09:00', () => {
    expect(kinds(dueReminders(project(), open, sentAssigned, new Date('2026-12-31T02:00:00Z')))).toEqual(['day_before']);
  });
  it('00:30 Bangkok on 1 Jan (still 31 Dec in UTC) sends nothing: before 09:00', () => {
    expect(dueReminders(project(), open, sentAssigned, new Date('2026-12-31T17:30:00Z'))).toEqual([]);
  });
  it('due_day fires on the Bangkok due date, not before 09:00', () => {
    expect(kinds(dueReminders(project(), open, sentAssigned, new Date('2027-01-01T02:00:00Z')))).toEqual(['due_day']);
    expect(dueReminders(project(), open, sentAssigned, new Date('2027-01-01T01:00:00Z'))).toEqual([]);
  });
  it('one day overdue: overdue_daily only', () => {
    expect(kinds(dueReminders(project(), open, sentAssigned, new Date('2027-01-02T02:00:00Z')))).toEqual(['overdue_daily']);
  });
  it('two days overdue: overdue_daily and admin_escalation', () => {
    expect(kinds(dueReminders(project(), open, sentAssigned, new Date('2027-01-03T02:00:00Z'))).sort())
      .toEqual(['admin_escalation', 'overdue_daily']);
  });
  it('all steps done: nothing', () => {
    expect(dueReminders(project(), [step({ status: 'done' })], new Set(), new Date('2027-01-03T02:00:00Z'))).toEqual([]);
  });
  it('a key already in the sent log is not returned again', () => {
    const now = new Date('2027-01-01T02:00:00Z');
    const first = dueReminders(project(), open, sentAssigned, now);
    const sent = new Set([...sentAssigned, ...first.map((r) => r.key)]);
    expect(dueReminders(project(), open, sent, now)).toEqual([]);
  });
});

describe('waiting_followup', () => {
  const far = project({ dueAt: new Date('2027-06-01T16:30:00Z') });
  const waiting = (followupDays: number | null) =>
    [step({ status: 'waiting_abroad', followupDays, statusSince: new Date('2026-12-20T03:00:00Z') })];
  it('default 3 days: none at day 2, one at day 3', () => {
    expect(dueReminders(far, waiting(null), sentAssigned, new Date('2026-12-22T03:00:00Z'))).toEqual([]);
    const r = dueReminders(far, waiting(null), sentAssigned, new Date('2026-12-23T03:00:00Z'));
    expect(kinds(r)).toEqual(['waiting_followup']);
    expect(r[0].stepId).toBe('s1');
  });
  it('7 days chosen: none at day 3, one at day 7', () => {
    expect(dueReminders(far, waiting(7), sentAssigned, new Date('2026-12-23T03:00:00Z'))).toEqual([]);
    expect(kinds(dueReminders(far, waiting(7), sentAssigned, new Date('2026-12-27T03:00:00Z')))).toEqual(['waiting_followup']);
  });
  it('1 day chosen: a different key each day', () => {
    const a = dueReminders(far, waiting(1), sentAssigned, new Date('2026-12-21T03:00:00Z'));
    const b = dueReminders(far, waiting(1), sentAssigned, new Date('2026-12-22T03:00:00Z'));
    expect(a).toHaveLength(1);
    expect(b).toHaveLength(1);
    expect(a[0].key).not.toBe(b[0].key);
  });
  it('same period, already sent: nothing', () => {
    const now = new Date('2026-12-24T03:00:00Z');
    const first = dueReminders(far, waiting(3), sentAssigned, now);
    const sent = new Set([...sentAssigned, ...first.map((r) => r.key)]);
    expect(dueReminders(far, waiting(3), sent, new Date('2026-12-25T03:00:00Z'))).toEqual([]);
  });
});
