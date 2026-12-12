import { describe, expect, it, vi } from 'vitest';
import { createLinkCode, createSender, LINK_TTL_MS, processUpdates, type LinkStore } from '../telegram';

const memStore = () => {
  const codes = new Map<string, { uid: string; expiresAt: number }>();
  const chats = new Map<string, number>();
  const store: LinkStore = {
    put: async (c, r) => { codes.set(c, r); },
    take: async (c) => { const r = codes.get(c) ?? null; codes.delete(c); return r; },
    setChatId: async (uid, id) => { chats.set(uid, id); },
  };
  return { store, chats };
};
const now = new Date('2026-12-21T03:00:00Z');
const upd = (text: string, chat = 77) => ({ update_id: 1, message: { chat: { id: chat }, text } });

describe('linking', () => {
  it('a valid code links the chat and is consumed', async () => {
    const { store, chats } = memStore(); const reply = vi.fn();
    const code = await createLinkCode('u1', store, now);
    expect(code).toMatch(/^[A-Z2-9]{8}$/);
    await processUpdates([upd(`/start ${code}`)], { store, now, reply });
    expect(chats.get('u1')).toBe(77);
    await processUpdates([upd(code, 88)], { store, now, reply }); // reuse
    expect(chats.get('u1')).toBe(77);
    expect(reply).toHaveBeenLastCalledWith(88, expect.stringContaining('ไม่ถูกต้อง'));
  });

  it('an expired code is rejected', async () => {
    const { store, chats } = memStore(); const reply = vi.fn();
    const code = await createLinkCode('u1', store, now);
    await processUpdates([upd(code)], { store, now: new Date(now.getTime() + LINK_TTL_MS + 1), reply });
    expect(chats.size).toBe(0);
    expect(reply).toHaveBeenCalledWith(77, expect.stringContaining('หมดอายุ'));
  });

  it('is case-insensitive, and ignores updates without text', async () => {
    const { store, chats } = memStore(); const reply = vi.fn();
    const code = await createLinkCode('u1', store, now);
    await processUpdates([{ update_id: 2, message: { chat: { id: 5 } } }, { update_id: 3 }, upd(code.toLowerCase())], { store, now, reply });
    expect(chats.get('u1')).toBe(77);
  });
});

describe('sendTelegram', () => {
  const mk = (status: number, t = { v: 0 }) => {
    const sleeps: number[] = [];
    const send = createSender({ http: async () => status, now: () => t.v, sleep: async (ms) => { sleeps.push(ms); t.v += ms; } });
    return { send, sleeps, t };
  };
  it.each([[200, 'ok'], [429, 'rate_limited'], [403, 'blocked'], [500, 'error']])('HTTP %i → %s', async (s, r) => {
    expect(await mk(s).send(1, 'x')).toBe(r);
  });
  it('a network failure is "error", not a throw', async () => {
    const send = createSender({ http: async () => { throw new Error('net'); }, now: () => 0, sleep: async () => {} });
    expect(await send(1, 'x')).toBe('error');
  });
  it('at most one message per second per chat; other chats are not delayed', async () => {
    const { send, sleeps, t } = mk(200);
    await send(1, 'a'); await send(1, 'b'); await send(2, 'c');
    expect(sleeps).toEqual([1000]);
    expect(t.v).toBe(1000);
  });
});
