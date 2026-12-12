import { useCallback, useState } from 'react';
import type { Step, StepLog, StepStatus } from '../model';
import { nextLogEntry } from '../logic/stepTime';
import { DEFAULT_FOLLOWUP_DAYS } from '../logic/reminders';

export interface StepWrite {
  step: Step;
  /** null when only the follow-up interval changed (the status did not). */
  log: StepLog | null;
}

export interface StepsApi {
  steps: Step[];
  logs: StepLog[];
  add(title: string): void;
  /** Writes the step and one StepLog together. followupDays is kept only for waiting_abroad. */
  setStatus(id: string, to: StepStatus, followupDays?: number): Promise<void>;
}

/** Pure: the single step update + log entry a status change produces, or null if nothing changes. */
export function applyStatusChange(
  step: Step, to: StepStatus, followupDays: number | undefined, by: string, now: Date, logId: string,
): StepWrite | null {
  const nextDays = to === 'waiting_abroad' ? (followupDays ?? step.followupDays ?? DEFAULT_FOLLOWUP_DAYS) : null;
  const entry = nextLogEntry(step.status, to);
  if (!entry) {
    // Same status: nothing to write, except a new follow-up interval while waiting_abroad (step only, no log).
    if (to === 'waiting_abroad' && nextDays !== step.followupDays) return { step: { ...step, followupDays: nextDays }, log: null };
    return null;
  }
  return {
    step: { ...step, status: to, followupDays: nextDays, statusSince: now },
    log: {
      id: logId, stepId: step.id, projectId: step.projectId, unitId: step.unitId,
      from: entry.from, to: entry.to, at: now, by,
    },
  };
}

/** In-memory implementation used until the Firestore layer is connected. */
export function useMemorySteps(opts: {
  projectId: string; unitId: string; uid: string; initial: Step[];
  now?: () => Date; onWrite?: (w: StepWrite) => void;
}): StepsApi {
  const { projectId, unitId, uid, now = () => new Date(), onWrite } = opts;
  const [steps, setSteps] = useState<Step[]>(opts.initial);
  const [logs, setLogs] = useState<StepLog[]>([]);

  const add = useCallback((title: string) => {
    const t = title.trim();
    if (!t) return;
    const at = now();
    setSteps((cur) => [...cur, {
      id: `${projectId}-s${cur.length + 1}-${at.getTime()}`, projectId, unitId, title: t,
      order: cur.length + 1, status: 'not_started', followupDays: null, statusSince: at, createdAt: at,
    }]);
  }, [projectId, unitId]); // eslint-disable-line react-hooks/exhaustive-deps

  const setStatus = useCallback(async (id: string, to: StepStatus, followupDays?: number) => {
    const cur = steps.find((s) => s.id === id);
    if (!cur) return;
    const w = applyStatusChange(cur, to, followupDays, uid, now(), `log-${id}-${now().getTime()}`);
    if (!w) return;
    setSteps((all) => all.map((s) => (s.id === id ? w.step : s)));
    if (w.log) setLogs((all) => [...all, w.log as StepLog]);
    onWrite?.(w);
  }, [steps, uid]); // eslint-disable-line react-hooks/exhaustive-deps

  return { steps, logs, add, setStatus };
}
