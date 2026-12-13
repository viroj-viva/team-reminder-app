import type { Project, Step } from '../model';

export type ReminderKind =
  | 'assigned' | 'day_before' | 'due_day' | 'overdue_daily' | 'admin_escalation' | 'waiting_followup' | 'friday_heads_up';

export interface Reminder {
  projectId: string;
  stepId?: string;
  kind: ReminderKind;
  key: string;
}
export type SentLog = Set<string>;

export const REMIND_HOUR_BKK = 9;
export const DEFAULT_FOLLOWUP_DAYS = 3;
const DAY_MS = 86_400_000;
const BKK_OFFSET_MS = 7 * 3_600_000;

const shifted = (d: Date) => new Date(d.getTime() + BKK_OFFSET_MS);
/** Bangkok calendar date as YYYY-MM-DD. */
export const bangkokDate = (d: Date): string => shifted(d).toISOString().slice(0, 10);
const dayNumber = (d: Date): number => Math.floor(shifted(d).getTime() / DAY_MS);
/** 0 = Sunday ... 5 = Friday, 6 = Saturday, by the Bangkok calendar. */
export const bangkokWeekday = (d: Date): number => shifted(d).getUTCDay();
export const bangkokHour = (d: Date): number => shifted(d).getUTCHours();

export function dueReminders(project: Project, steps: Step[], sent: SentLog, now: Date): Reminder[] {
  if (steps.length > 0 && steps.every((s) => s.status === 'done')) return [];
  const out: Reminder[] = [];
  const add = (kind: ReminderKind, key: string, stepId?: string) => {
    if (!sent.has(key)) out.push({ projectId: project.id, kind, key, ...(stepId ? { stepId } : {}) });
  };

  add('assigned', `${project.id}:assigned:${bangkokDate(project.createdAt)}`);

  if (bangkokHour(now) < REMIND_HOUR_BKK) return out;

  const today = bangkokDate(now);
  const untilDue = dayNumber(project.dueAt) - dayNumber(now);
  if (untilDue === 1) add('day_before', `${project.id}:day_before:${today}`);
  if (untilDue === 0) add('due_day', `${project.id}:due_day:${today}`);
  if (untilDue < 0) add('overdue_daily', `${project.id}:overdue_daily:${today}`);
  if (untilDue <= -2) add('admin_escalation', `${project.id}:admin_escalation:${today}`);
  // The office is closed Sat/Sun and the worker runs Mon-Fri only: on Friday, warn about deadlines on Sunday
  // (2 days away) and Monday (3 days away). A Saturday deadline is already covered by day_before.
  if (bangkokWeekday(now) === 5 && (untilDue === 2 || untilDue === 3)) add('friday_heads_up', `${project.id}:friday_heads_up:${today}`);

  for (const s of steps) {
    if (s.status !== 'waiting_abroad') continue;
    const every = s.followupDays ?? DEFAULT_FOLLOWUP_DAYS;
    const elapsed = dayNumber(now) - dayNumber(s.statusSince);
    const period = Math.floor(elapsed / every);
    if (period >= 1) add('waiting_followup', `${s.id}:waiting_followup:${period}`, s.id);
  }
  return out;
}
