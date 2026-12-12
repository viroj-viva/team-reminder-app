import type { Project, Step, StepLog, StepStatus } from '../../model';

export const project = (over: Partial<Project> = {}): Project => ({
  id: 'p1', title: 'ขึ้นทะเบียน', kind: 'assigned', unitId: 'registration', createdBy: 'admin',
  dueAt: new Date('2027-01-01T16:30:00Z'), details: '', createdAt: new Date('2026-12-20T03:00:00Z'), ...over,
});

export const step = (over: Partial<Step> = {}): Step => ({
  id: 's1', projectId: 'p1', unitId: 'registration', title: 'ขั้นตอน', order: 1,
  status: 'not_started', followupDays: null, statusSince: new Date('2026-12-20T03:00:00Z'),
  createdAt: new Date('2026-12-20T03:00:00Z'), ...over,
});

export const log = (to: StepStatus, at: string, from: StepStatus | null = null): StepLog => ({
  id: `${to}-${at}`, stepId: 's1', projectId: 'p1', unitId: 'registration', from, to, at: new Date(at), by: 'u1',
});
