import type { Project, Step, StepLog } from './model';

/** Sample data for the preview only. Replaced by Firestore in the data layer task. */
const d = (s: string) => new Date(s);
export const demoProjects: Project[] = [
  { id: 'p1', title: 'ขึ้นทะเบียนอาหารสุนัขนำเข้า', kind: 'assigned', unitId: 'registration', createdBy: 'admin',
    dueAt: d('2027-01-20T16:59:59Z'), details: 'ยื่นเอกสารกับ อย. และรอผลตรวจจากต่างประเทศ', createdAt: d('2026-12-01T03:00:00Z') },
  { id: 'p2', title: 'นับสต็อกท้ายปี', kind: 'micro', unitId: 'branch-05', createdBy: 'u5',
    dueAt: d('2026-12-10T16:59:59Z'), details: '', createdAt: d('2026-12-01T03:00:00Z') },
];
const mk = (id: string, projectId: string, unitId: string, order: number, title: string, status: Step['status'], followupDays: number | null = null): Step => ({
  id, projectId, unitId, order, title, status, followupDays, statusSince: d('2026-12-05T03:00:00Z'), createdAt: d('2026-12-01T03:00:00Z'),
});
export const demoSteps: Step[] = [
  mk('s1', 'p1', 'registration', 1, 'เตรียมเอกสารสินค้า', 'done'),
  mk('s2', 'p1', 'registration', 2, 'ยื่นคำขอ อย.', 'done'),
  mk('s3', 'p1', 'registration', 3, 'รอผลตรวจจากต่างประเทศ', 'waiting_abroad', 3),
  mk('s4', 'p1', 'registration', 4, 'ชำระค่าธรรมเนียม', 'not_started'),
  mk('s5', 'p1', 'registration', 5, 'รับใบทะเบียน', 'not_started'),
  mk('s6', 'p2', 'branch-05', 1, 'นับสินค้าหน้าร้าน', 'in_progress'),
  mk('s7', 'p2', 'branch-05', 2, 'นับสินค้าในสต็อก', 'not_started'),
];
const L = (id: string, stepId: string, projectId: string, unitId: string, from: StepLog['from'], to: StepLog['to'], at: string): StepLog =>
  ({ id, stepId, projectId, unitId, from, to, at: d(at), by: 'u1' });
export const demoLogs: Record<string, StepLog[]> = {
  s1: [L('l1', 's1', 'p1', 'registration', null, 'in_progress', '2026-12-02T03:00:00Z'), L('l2', 's1', 'p1', 'registration', 'in_progress', 'done', '2026-12-04T03:00:00Z')],
  s2: [L('l3', 's2', 'p1', 'registration', null, 'in_progress', '2026-12-04T03:00:00Z'), L('l4', 's2', 'p1', 'registration', 'in_progress', 'done', '2026-12-06T03:00:00Z')],
  s3: [L('l5', 's3', 'p1', 'registration', null, 'in_progress', '2026-12-06T03:00:00Z'), L('l6', 's3', 'p1', 'registration', 'in_progress', 'waiting_abroad', '2026-12-07T03:00:00Z')],
  s6: [L('l7', 's6', 'p2', 'branch-05', null, 'in_progress', '2026-12-08T03:00:00Z')],
};
