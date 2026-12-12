export interface LinkStore {
  put(code: string, rec: { uid: string; expiresAt: number }): Promise<void>;
  /** Returns the record and deletes it (single use), or null. */
  take(code: string): Promise<{ uid: string; expiresAt: number } | null>;
  setChatId(uid: string, chatId: number): Promise<void>;
}

export interface TgUpdate { update_id: number; message?: { chat: { id: number }; text?: string } }

export const LINK_TTL_MS = 15 * 60_000;
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export async function createLinkCode(
  uid: string, store: LinkStore, now: Date, rand: () => number = Math.random,
): Promise<string> {
  const code = Array.from({ length: 8 }, () => ALPHABET[Math.floor(rand() * ALPHABET.length)]).join('');
  await store.put(code, { uid, expiresAt: now.getTime() + LINK_TTL_MS });
  return code;
}

export async function processUpdates(
  updates: TgUpdate[],
  deps: { store: LinkStore; now: Date; reply: (chatId: number, text: string) => Promise<unknown> },
): Promise<void> {
  for (const u of updates) {
    const m = u.message;
    if (!m?.text) continue;
    const code = m.text.replace(/^\/start\s*/i, '').trim().toUpperCase();
    if (!code) { await deps.reply(m.chat.id, 'ส่งรหัสเชื่อมต่อจากแอปมาที่นี่ได้เลย'); continue; }
    const rec = await deps.store.take(code);
    if (!rec || rec.expiresAt < deps.now.getTime()) {
      await deps.reply(m.chat.id, 'รหัสไม่ถูกต้องหรือหมดอายุ กรุณาขอรหัสใหม่ในแอป');
      continue;
    }
    await deps.store.setChatId(rec.uid, m.chat.id);
    await deps.reply(m.chat.id, 'เชื่อมต่อ Telegram แล้ว จะเตือนงานที่นี่');
  }
}

export type SendResult = 'ok' | 'blocked' | 'rate_limited' | 'error';

/** One message per second per chat. http returns the HTTP status of the Bot API call. */
export function createSender(deps: {
  http: (chatId: number, text: string) => Promise<number>;
  now: () => number;
  sleep: (ms: number) => Promise<void>;
}) {
  const last = new Map<number, number>();
  return async function sendTelegram(chatId: number, text: string): Promise<SendResult> {
    const wait = (last.get(chatId) ?? -Infinity) + 1000 - deps.now();
    if (wait > 0) await deps.sleep(wait);
    last.set(chatId, deps.now());
    try {
      const status = await deps.http(chatId, text);
      if (status >= 200 && status < 300) return 'ok';
      if (status === 429) return 'rate_limited';
      if (status === 403) return 'blocked';
      return 'error';
    } catch {
      return 'error';
    }
  };
}

/** Real HTTP call to the Telegram Bot API. */
export const telegramHttp = (token: string) => async (chatId: number, text: string): Promise<number> =>
  (await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ chat_id: chatId, text }),
  })).status;
