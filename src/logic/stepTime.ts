import type { StepLog, StepStatus } from '../model';

export interface Durations {
  workingMs: number;
  waitingMs: number;
  totalMs: number;
}

/** Calendar time per step, from its status log. Time in not_started is not counted. */
export function stepDurations(log: StepLog[], now: Date): Durations {
  const entries = [...log].sort((a, b) => a.at.getTime() - b.at.getTime());
  let workingMs = 0;
  let waitingMs = 0;
  let startedAt: number | null = null;
  let endedAt: number | null = null;
  for (let i = 0; i < entries.length; i++) {
    const cur = entries[i];
    const from = cur.at.getTime();
    if (startedAt === null && cur.to !== 'not_started') startedAt = from;
    if (cur.to === 'done') {
      endedAt = from;
      break;
    }
    const until = i + 1 < entries.length ? entries[i + 1].at.getTime() : now.getTime();
    const span = Math.max(0, until - from);
    if (cur.to === 'in_progress') workingMs += span;
    else if (cur.to === 'waiting_abroad') waitingMs += span;
  }
  const end = endedAt ?? now.getTime();
  const totalMs = startedAt === null ? 0 : Math.max(0, end - startedAt);
  return { workingMs, waitingMs, totalMs };
}

export function nextLogEntry(
  current: StepStatus,
  to: StepStatus,
): { from: StepStatus; to: StepStatus } | null {
  return current === to ? null : { from: current, to };
}
