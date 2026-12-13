// Entry point run by GitHub Actions every 30 minutes on weekday office hours. NOT covered by automated tests: it needs a real
// Firebase project and Telegram bot (checked by hand in Task 11). All logic it calls is tested in worker/__tests__.
import { cert, initializeApp } from 'firebase-admin/app';
import { getFirestore, Timestamp, type DocumentData } from 'firebase-admin/firestore';
import { getMessaging } from 'firebase-admin/messaging';
import type { AppUser, Project, Step } from '../src/model';
import { runReminderCycle, sendHeartbeat, type Deps } from './run';
import { createSender, processUpdates, telegramHttp, type LinkStore, type TgUpdate } from './telegram';
import { sendPush, withoutTokens } from './push';
import { describeError, parseServiceAccount, queryReads, READS_BUDGET_PER_RUN } from './safe';

// Public repo => public logs: on any failure print only the error class and code, never message or stack.
const fail = (e: unknown) => { console.error(`worker failed: ${describeError(e)}`); process.exit(1); };
process.on('uncaughtException', fail);
process.on('unhandledRejection', fail);

const required = (k: string): string => { const v = process.env[k]; if (!v) throw new Error(`Missing env ${k}`); return v; };
const token = required('TELEGRAM_BOT_TOKEN');
initializeApp({ credential: cert(parseServiceAccount(required('FIREBASE_SERVICE_ACCOUNT'))) });
const db = getFirestore();

// Counts only (no names or content): lets the run log show how close we are to the free read quota.
let reads = 0;
const counted = async <S extends { size: number }>(p: Promise<S>): Promise<S> => { const snap = await p; reads += queryReads(snap.size); return snap; };
const messaging = getMessaging();
const toDate = (v: unknown): Date => (v instanceof Timestamp ? v.toDate() : new Date(v as string));

const project = (id: string, d: DocumentData): Project => ({ id, title: d.title, kind: d.kind, unitId: d.unitId,
  createdBy: d.createdBy, dueAt: toDate(d.dueAt), details: d.details ?? '', createdAt: toDate(d.createdAt) });
const step = (id: string, d: DocumentData): Step => ({ id, projectId: d.projectId, unitId: d.unitId, title: d.title,
  order: d.order, status: d.status, followupDays: d.followupDays ?? null,
  statusSince: toDate(d.statusSince), createdAt: toDate(d.createdAt) });
const user = (id: string, d: DocumentData): AppUser => ({ uid: id, email: d.email, role: d.role, unitId: d.unitId ?? null,
  telegramChatId: d.telegramChatId, fcmTokens: d.fcmTokens });

const linkStore: LinkStore = {
  put: async (code, rec) => { await db.doc(`linkCodes/${code}`).set(rec); },
  take: async (code) => db.runTransaction(async (tx) => {
    const ref = db.doc(`linkCodes/${code}`); const snap = await tx.get(ref); reads += 1;
    if (!snap.exists) return null;
    tx.delete(ref);
    return snap.data() as { uid: string; expiresAt: number };
  }),
  setChatId: async (uid, chatId) => { await db.doc(`users/${uid}`).update({ telegramChatId: chatId }); },
};

const send = createSender({ http: telegramHttp(token), now: () => Date.now(), sleep: (ms) => new Promise((r) => setTimeout(r, ms)) });

async function pollTelegram(now: Date) {
  const metaRef = db.doc('meta/telegram');
  reads += 1;
  const offset = ((await metaRef.get()).data()?.offset as number | undefined) ?? 0;
  const res = await fetch(`https://api.telegram.org/bot${token}/getUpdates?offset=${offset}&timeout=0`);
  if (!res.ok) return;
  const updates = ((await res.json()) as { result: TgUpdate[] }).result;
  if (updates.length === 0) return;
  await processUpdates(updates, { store: linkStore, now, reply: (id, t) => send(id, t) });
  await metaRef.set({ offset: updates[updates.length - 1].update_id + 1 }, { merge: true });
}

const deps: Deps = {
  // Projects have no stored "done" flag (it is derived from steps), so all are read; finished ones yield no reminders.
  // KNOWN RISK for Task 10/11: reads per 15-min run grow with projects, steps and sentReminders. Measure against
  // the 50K/day free quota before deploying; likely fix is pruning old sentReminders and skipping long-finished projects.
  loadOpenProjects: async () => (await counted(db.collection('projects').get())).docs.map((d) => project(d.id, d.data())),
  loadSteps: async (pid) => (await counted(db.collection(`projects/${pid}/steps`).get())).docs.map((d) => step(d.id, d.data())),
  loadSentKeys: async () => new Set((await counted(db.collection('sentReminders').get())).docs.map((d) => d.id)),
  recordSent: async (key, at) => { await db.doc(`sentReminders/${key.replaceAll('/', '_')}`).set({ at: Timestamp.fromDate(at) }); },
  loadMembers: async (unitId) => (await counted(db.collection('users').where('unitId', '==', unitId).get())).docs.map((d) => user(d.id, d.data())),
  loadAdmins: async () => (await counted(db.collection('users').where('role', '==', 'admin').get())).docs.map((d) => user(d.id, d.data())),
  sendTelegram: send,
  sendPush: async (u, title, body) => {
    const { invalidTokens } = await sendPush(messaging, u.fcmTokens ?? [], title, body);
    if (invalidTokens.length > 0) await db.doc(`users/${u.uid}`).update({ fcmTokens: withoutTokens(u.fcmTokens, invalidTokens) });
  },
};

const now = new Date();
await pollTelegram(now);
const r = await runReminderCycle(now, deps);
const heartbeatRef = db.doc('meta/heartbeat');
await sendHeartbeat(now, {
  ...deps,
  lastHeartbeat: async () => { reads += 1; return (await heartbeatRef.get()).data()?.date ?? null; },
  setHeartbeat: async (date) => { await heartbeatRef.set({ date }); },
});
console.log(`reminders sent=${r.sent} failed=${r.failed} reads=${reads} budget=${READS_BUDGET_PER_RUN}${reads > READS_BUDGET_PER_RUN * 0.7 ? ' WARNING: over 70% of the per-run read budget' : ''}`);
