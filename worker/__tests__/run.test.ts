import { describe, expect, it, vi } from 'vitest';
import { runReminderCycle, type Deps } from '../run';
import { project, step } from '../../src/logic/__tests__/fixtures';
import type { AppUser, Project, Step } from '../../src/model';
import type { SendResult } from '../telegram';

const now = new Date('2026-12-21T03:00:00Z'); // 10:00 Bangkok
const user = (uid: string, unitId: string | null, extra: Partial<AppUser> = {}): AppUser =>
  ({ uid, email: `${uid}@x.com`, role: unitId ? 'member' : 'admin', unitId, ...extra });

function setup(opts: { projects: Project[]; steps?: Step[]; users: AppUser[]; tg?: (id: number) => SendResult }) {
  const sentKeys = new Set<string>();
  const tgCalls: [number, string][] = [];
  const pushCalls: string[] = [];
  const deps: Deps = {
    loadOpenProjects: async () => opts.projects,
    loadSteps: async (id) => (opts.steps ?? [step({ projectId: id })]).filter((s) => s.projectId === id),
    loadSentKeys: async () => sentKeys,
    recordSent: async (k) => { sentKeys.add(k); },
    loadMembers: async (unit) => opts.users.filter((u) => u.unitId === unit),
    loadAdmins: async () => opts.users.filter((u) => u.role === 'admin'),
    sendTelegram: async (id, text) => { tgCalls.push([id, text]); return opts.tg ? opts.tg(id) : 'ok'; },
    sendPush: async (u) => { pushCalls.push(u.uid); },
  };
  return { deps, sentKeys, tgCalls, pushCalls };
}

const fresh = project({ createdAt: new Date('2026-12-21T02:00:00Z'), dueAt: new Date('2027-02-01T16:59:59Z') });

describe('runReminderCycle', () => {
  it('sends each due reminder once; a second cycle sends 0', async () => {
    const s = setup({ projects: [fresh], users: [user('u1', 'registration', { telegramChatId: 11 })] });
    expect(await runReminderCycle(now, s.deps)).toEqual({ sent: 1, failed: 0 });
    expect(s.tgCalls).toHaveLength(1);
    expect(s.sentKeys.size).toBe(1);
    expect(await runReminderCycle(now, s.deps)).toEqual({ sent: 0, failed: 0 });
    expect(s.tgCalls).toHaveLength(1);
  });

  it('a blocked member falls back to push and the cycle finishes', async () => {
    const s = setup({ projects: [fresh], tg: () => 'blocked',
      users: [user('u1', 'registration', { telegramChatId: 11, fcmTokens: ['t'] }), user('u2', 'registration', { telegramChatId: 12 })] });
    const r = await runReminderCycle(now, s.deps);
    expect(s.pushCalls).toEqual(['u1']);
    expect(r).toEqual({ sent: 1, failed: 0 }); // u1 reached via push, u2 unreachable but the reminder was delivered
  });

  it('nobody reachable → counted failed, key not recorded, retried next cycle', async () => {
    const s = setup({ projects: [fresh], tg: () => 'blocked', users: [user('u1', 'registration', { telegramChatId: 11 })] });
    expect(await runReminderCycle(now, s.deps)).toEqual({ sent: 0, failed: 1 });
    expect(s.sentKeys.size).toBe(0);
  });

  it('a project of unit A never notifies unit B', async () => {
    const s = setup({ projects: [fresh], users: [user('a', 'registration', { telegramChatId: 1 }), user('b', 'branch-01', { telegramChatId: 2 })] });
    await runReminderCycle(now, s.deps);
    expect(s.tgCalls.map(([id]) => id)).toEqual([1]);
  });

  it('a waiting_followup reaches only members of the step\'s unit', async () => {
    const waiting = step({ id: 'w', projectId: 'p1', status: 'waiting_abroad', followupDays: 1, statusSince: new Date('2026-12-18T03:00:00Z') });
    const s = setup({ projects: [fresh], steps: [waiting],
      users: [user('a', 'registration', { telegramChatId: 1 }), user('b', 'sales', { telegramChatId: 2 })] });
    await runReminderCycle(now, s.deps);
    expect(s.tgCalls.some(([id, t]) => id === 1 && t.includes('ติดตาม'))).toBe(true);
    expect(s.tgCalls.some(([id]) => id === 2)).toBe(false);
  });

  it('admin_escalation goes to Admins only', async () => {
    const overdue = project({ dueAt: new Date('2026-12-18T16:59:59Z'), createdAt: new Date('2026-12-01T03:00:00Z') });
    const s = setup({ projects: [overdue], users: [user('m', 'registration', { telegramChatId: 1 }), user('adm', null, { telegramChatId: 9 })] });
    await runReminderCycle(now, s.deps);
    const esc = s.tgCalls.filter(([, t]) => t.includes('เกิน 2 วัน'));
    expect(esc.map(([id]) => id)).toEqual([9]);
  });

  it('time-based reminders wait for 09:00 Bangkok (the "assigned" notice is immediate by design)', async () => {
    const dueTomorrow = project({ createdAt: new Date('2026-12-01T03:00:00Z'), dueAt: new Date('2026-12-22T16:59:59Z') });
    const s = setup({ projects: [dueTomorrow], users: [user('u1', 'registration', { telegramChatId: 11 })] });
    s.sentKeys.add('p1:assigned:2026-12-01');
    const early = new Date('2026-12-20T23:30:00Z'); // 06:30 Bangkok on 21 Dec
    expect(await runReminderCycle(early, s.deps)).toEqual({ sent: 0, failed: 0 });
    expect(await runReminderCycle(now, s.deps)).toEqual({ sent: 1, failed: 0 }); // 10:00 → day_before
  });

  it('a push error does not abort the cycle', async () => {
    const s = setup({ projects: [fresh], users: [user('u1', 'registration', { fcmTokens: ['t'] })] });
    s.deps.sendPush = vi.fn(async () => { throw new Error('boom'); });
    expect(await runReminderCycle(now, s.deps)).toEqual({ sent: 0, failed: 1 });
  });
});

describe('reminderText for the Friday heads-up', () => {
  it('names the due weekday and date (Bangkok)', async () => {
    const { reminderText } = await import('../run');
    const r = { projectId: 'p1', kind: 'friday_heads_up' as const, key: 'k' };
    expect(reminderText(r, project({ title: 'ยื่นเอกสาร', dueAt: new Date('2026-12-20T16:30:00Z') }))).toBe('ครบกำหนดวันอาทิตย์ 20/12: ยื่นเอกสาร');
    expect(reminderText(r, project({ title: 'ยื่นเอกสาร', dueAt: new Date('2026-12-21T16:30:00Z') }))).toBe('ครบกำหนดวันจันทร์ 21/12: ยื่นเอกสาร');
  });
});
