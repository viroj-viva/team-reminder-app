import { describe, expect, it } from 'vitest';
import { sendHeartbeat, type HeartbeatDeps } from '../run';
import type { AppUser } from '../../src/model';

const admin = (uid: string, extra: Partial<AppUser> = {}): AppUser => ({ uid, email: `${uid}@x.com`, role: 'admin', unitId: null, ...extra });
const at = (iso: string) => new Date(iso);

function setup(admins: AppUser[], opts: { last?: string | null; tg?: 'ok' | 'blocked' } = {}) {
  let last: string | null = opts.last ?? null;
  const tg: [number, string][] = [];
  const push: string[] = [];
  let adminLoads = 0;
  const deps: HeartbeatDeps = {
    lastHeartbeat: async () => last,
    setHeartbeat: async (d) => { last = d; },
    loadAdmins: async () => { adminLoads++; return admins; },
    sendTelegram: async (id, text) => { tg.push([id, text]); return opts.tg ?? 'ok'; },
    sendPush: async (u) => { push.push(u.uid); },
  };
  return { deps, tg, push, get last() { return last; }, get adminLoads() { return adminLoads; } };
}

describe('sendHeartbeat', () => {
  it('sends one heartbeat to every Admin after 09:00 Bangkok and records the date', async () => {
    const s = setup([admin('a', { telegramChatId: 1 }), admin('b', { telegramChatId: 2 })]);
    expect(await sendHeartbeat(at('2026-12-21T02:15:00Z'), s.deps)).toBe(true); // 09:15 Bangkok
    expect(s.tg.map(([id]) => id)).toEqual([1, 2]);
    expect(s.tg[0][1]).toContain('ทำงานปกติ');
    expect(s.tg[0][1]).toContain('2026-12-21');
    expect(s.last).toBe('2026-12-21');
  });
  it('does nothing before 09:00 Bangkok, and does not even load the Admins', async () => {
    const s = setup([admin('a', { telegramChatId: 1 })]);
    expect(await sendHeartbeat(at('2026-12-21T01:45:00Z'), s.deps)).toBe(false); // 08:45
    expect(s.tg).toHaveLength(0);
    expect(s.adminLoads).toBe(0);
  });
  it('sends only once a day: later runs the same day skip without loading Admins', async () => {
    const s = setup([admin('a', { telegramChatId: 1 })], { last: '2026-12-21' });
    expect(await sendHeartbeat(at('2026-12-21T06:00:00Z'), s.deps)).toBe(false);
    expect(s.tg).toHaveLength(0);
    expect(s.adminLoads).toBe(0);
  });
  it('sends again the next day', async () => {
    const s = setup([admin('a', { telegramChatId: 1 })], { last: '2026-12-21' });
    expect(await sendHeartbeat(at('2026-12-22T02:15:00Z'), s.deps)).toBe(true);
    expect(s.last).toBe('2026-12-22');
  });
  it('is not recorded when nobody was reached, so the next run tries again', async () => {
    const s = setup([admin('a', { telegramChatId: 1 })], { tg: 'blocked' });
    expect(await sendHeartbeat(at('2026-12-21T02:15:00Z'), s.deps)).toBe(false);
    expect(s.last).toBeNull();
  });
  it('falls back to push when Telegram is blocked', async () => {
    const s = setup([admin('a', { telegramChatId: 1, fcmTokens: ['t'] })], { tg: 'blocked' });
    expect(await sendHeartbeat(at('2026-12-21T02:15:00Z'), s.deps)).toBe(true);
    expect(s.push).toEqual(['a']);
  });
});
