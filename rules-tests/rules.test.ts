import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, it } from 'vitest';
import {
  assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { collection, deleteDoc, doc, getDoc, getDocs, query, setDoc, updateDoc, where } from 'firebase/firestore';

let env: RulesTestEnvironment;
const ADMIN_EMAIL = 'viroj@petloverscentre.com';
const t = (n: number) => new Date(`2027-01-0${n}T00:00:00Z`);

const as = {
  admin: () => env.authenticatedContext('admin', { email: ADMIN_EMAIL }).firestore(),
  a: () => env.authenticatedContext('memberA', { email: 'a@example.com' }).firestore(),
  b: () => env.authenticatedContext('memberB', { email: 'b@example.com' }).firestore(),
  anon: () => env.unauthenticatedContext().firestore(),
  newUser: (email: string) => env.authenticatedContext('newbie', { email }).firestore(),
};

const projectDoc = (over: object = {}) => ({
  title: 'งาน', kind: 'micro', unitId: 'branch-01', createdBy: 'memberA', dueAt: t(5), details: '', createdAt: t(1), ...over,
});
const stepDoc = (over: object = {}) => ({
  projectId: 'pA', unitId: 'branch-01', title: 'ขั้น', order: 1, status: 'not_started',
  followupDays: null, statusSince: t(1), createdAt: t(1), ...over,
});
const logDoc = (over: object = {}) => ({
  stepId: 'sA', projectId: 'pA', unitId: 'branch-01', from: null, to: 'in_progress', at: t(2), by: 'memberA', ...over,
});

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'rules-test',
    firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 },
  });
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'users/admin'), { uid: 'admin', email: ADMIN_EMAIL, role: 'admin', unitId: null });
    await setDoc(doc(db, 'users/memberA'), { uid: 'memberA', email: 'a@example.com', role: 'member', unitId: 'branch-01' });
    await setDoc(doc(db, 'users/memberB'), { uid: 'memberB', email: 'b@example.com', role: 'member', unitId: 'branch-02' });
    await setDoc(doc(db, 'projects/pA'), projectDoc({ kind: 'assigned', createdBy: 'admin' }));
    await setDoc(doc(db, 'projects/mA'), projectDoc());
    await setDoc(doc(db, 'projects/pB'), projectDoc({ unitId: 'branch-02', kind: 'assigned', createdBy: 'admin' }));
    await setDoc(doc(db, 'projects/pA/steps/sA'), stepDoc());
    await setDoc(doc(db, 'projects/pB/steps/sB'), stepDoc({ projectId: 'pB', unitId: 'branch-02' }));
    await setDoc(doc(db, 'stepLogs/lA'), logDoc());
    await setDoc(doc(db, 'stepLogs/lB'), logDoc({ stepId: 'sB', projectId: 'pB', unitId: 'branch-02', by: 'memberB' }));
    await setDoc(doc(db, 'invites/new@example.com'), { emailLower: 'new@example.com', unitId: 'branch-03', role: 'member' });
  });
});
afterAll(() => env.cleanup());

describe('admin', () => {
  it('reads everything and writes projects, steps and units', async () => {
    const db = as.admin();
    await assertSucceeds(getDoc(doc(db, 'projects/pB')));
    await assertSucceeds(getDoc(doc(db, 'stepLogs/lB')));
    await assertSucceeds(setDoc(doc(db, 'projects/new'), projectDoc({ kind: 'assigned', createdBy: 'admin', unitId: 'sales' })));
    await assertSucceeds(setDoc(doc(db, 'units/sales'), { name: 'ฝ่ายขาย', kind: 'sales' }));
  });
  it('can create an invite and change a user role', async () => {
    const db = as.admin();
    await assertSucceeds(setDoc(doc(db, 'invites/x@example.com'), { emailLower: 'x@example.com', unitId: 'sales', role: 'member' }));
    await assertSucceeds(updateDoc(doc(db, 'users/memberB'), { role: 'admin' }));
    await env.withSecurityRulesDisabled((c) => setDoc(doc(c.firestore(), 'users/memberB'), { uid: 'memberB', email: 'b@example.com', role: 'member', unitId: 'branch-02' }));
  });
});

describe('member reads (unit isolation)', () => {
  it('reads own unit projects, steps and logs', async () => {
    const db = as.a();
    await assertSucceeds(getDoc(doc(db, 'projects/pA')));
    await assertSucceeds(getDoc(doc(db, 'projects/pA/steps/sA')));
    await assertSucceeds(getDoc(doc(db, 'stepLogs/lA')));
    await assertSucceeds(getDocs(query(collection(as.a(), 'projects'), where('unitId', '==', 'branch-01'))));
  });
  it("cannot read another unit's project, step or log by ID", async () => {
    const db = as.a();
    await assertFails(getDoc(doc(db, 'projects/pB')));
    await assertFails(getDoc(doc(db, 'projects/pB/steps/sB')));
    await assertFails(getDoc(doc(db, 'stepLogs/lB')));
  });
  it('cannot list all projects', async () => {
    await assertFails(getDocs(collection(as.a(), 'projects')));
  });
  it('signed-out visitors read nothing', async () => {
    await assertFails(getDoc(doc(as.anon(), 'projects/pA')));
  });
});

describe('member projects', () => {
  it('creates a micro project in own unit as self', async () => {
    await assertSucceeds(setDoc(doc(as.a(), 'projects/m1'), projectDoc()));
  });
  it('cannot create an assigned project, or one in another unit, or as someone else', async () => {
    const db = as.a();
    await assertFails(setDoc(doc(db, 'projects/m2'), projectDoc({ kind: 'assigned' })));
    await assertFails(setDoc(doc(db, 'projects/m3'), projectDoc({ unitId: 'branch-02' })));
    await assertFails(setDoc(doc(db, 'projects/m4'), projectDoc({ createdBy: 'memberB' })));
  });
  it('fills details of an assigned project but cannot change kind, unit, creator or due date', async () => {
    const db = as.a();
    await assertSucceeds(updateDoc(doc(db, 'projects/pA'), { details: 'ข้อมูลเพิ่ม' }));
    await assertFails(updateDoc(doc(db, 'projects/pA'), { kind: 'micro' }));
    await assertFails(updateDoc(doc(db, 'projects/pA'), { unitId: 'branch-02' }));
    await assertFails(updateDoc(doc(db, 'projects/pA'), { createdBy: 'memberA' }));
    await assertFails(updateDoc(doc(db, 'projects/pA'), { dueAt: t(9) }));
  });
  it('deletes own micro project but not an assigned one', async () => {
    await assertSucceeds(deleteDoc(doc(as.a(), 'projects/mA')));
    await assertFails(deleteDoc(doc(as.a(), 'projects/pA')));
  });
});

describe('steps and logs', () => {
  it('adds and updates steps under an own-unit project', async () => {
    const db = as.a();
    await assertSucceeds(setDoc(doc(db, 'projects/pA/steps/s2'), stepDoc({ order: 2 })));
    await assertSucceeds(updateDoc(doc(db, 'projects/pA/steps/s2'), { status: 'waiting_abroad', followupDays: 5 }));
  });
  it("cannot add steps under another unit's project, or move a step to another unit", async () => {
    const db = as.a();
    await assertFails(setDoc(doc(db, 'projects/pB/steps/s9'), stepDoc({ projectId: 'pB', unitId: 'branch-02' })));
    await assertFails(setDoc(doc(db, 'projects/pB/steps/s9'), stepDoc({ projectId: 'pB' })));
    await assertFails(updateDoc(doc(db, 'projects/pA/steps/sA'), { unitId: 'branch-02' }));
  });
  it('writes a log entry for an own step as self', async () => {
    await assertSucceeds(setDoc(doc(as.a(), 'stepLogs/new1'), logDoc({ to: 'done', from: 'in_progress' })));
  });
  it("cannot log as someone else or for another unit's step", async () => {
    const db = as.a();
    await assertFails(setDoc(doc(db, 'stepLogs/bad1'), logDoc({ by: 'memberB' })));
    await assertFails(setDoc(doc(db, 'stepLogs/bad2'), logDoc({ stepId: 'sB', projectId: 'pB', unitId: 'branch-01' })));
    await assertFails(setDoc(doc(db, 'stepLogs/bad3'), logDoc({ stepId: 'sB', projectId: 'pB', unitId: 'branch-02' })));
  });
  it('nobody, not even Admin, edits or deletes a log entry', async () => {
    await assertFails(updateDoc(doc(as.admin(), 'stepLogs/lA'), { to: 'done' }));
    await assertFails(deleteDoc(doc(as.admin(), 'stepLogs/lA')));
    await assertFails(updateDoc(doc(as.a(), 'stepLogs/lA'), { to: 'done' }));
    await assertFails(deleteDoc(doc(as.a(), 'stepLogs/lA')));
  });
});

describe('users and invites', () => {
  it('a member cannot change own role or unit, but can update push tokens', async () => {
    const db = as.a();
    await assertFails(updateDoc(doc(db, 'users/memberA'), { role: 'admin' }));
    await assertFails(updateDoc(doc(db, 'users/memberA'), { unitId: 'branch-02' }));
    await assertSucceeds(updateDoc(doc(db, 'users/memberA'), { fcmTokens: ['tok'] }));
  });
  it('a member cannot create invites or an admin profile', async () => {
    await assertFails(setDoc(doc(as.a(), 'invites/evil@example.com'), { emailLower: 'evil@example.com', unitId: null, role: 'admin' }));
    await assertFails(setDoc(doc(as.a(), 'users/memberB2'), { uid: 'memberB2', email: 'x@y.z', role: 'admin', unitId: null }));
  });
  it('an invited person creates own profile exactly as invited, matching email case-insensitively', async () => {
    const db = as.newUser('New@Example.com');
    await assertSucceeds(setDoc(doc(db, 'users/newbie'), { uid: 'newbie', email: 'New@Example.com', role: 'member', unitId: 'branch-03' }));
  });
  it('profile that differs from the invite is rejected; no invite is rejected', async () => {
    const db = as.newUser('new@example.com');
    await assertFails(setDoc(doc(db, 'users/newbie'), { uid: 'newbie', email: 'new@example.com', role: 'admin', unitId: 'branch-03' }));
    await assertFails(setDoc(doc(db, 'users/newbie'), { uid: 'newbie', email: 'new@example.com', role: 'member', unitId: 'sales' }));
    await assertFails(setDoc(doc(as.newUser('nobody@example.com'), 'users/newbie'), { uid: 'newbie', email: 'nobody@example.com', role: 'member', unitId: 'sales' }));
  });
});

describe('Telegram link codes', () => {
  const soon = () => Date.now() + 60 * 60_000;
  const code = (over: object = {}) => ({ uid: 'memberA', expiresAt: soon(), ...over });

  it('a signed-in user creates a code for themself, Admin included', async () => {
    await assertSucceeds(setDoc(doc(as.a(), 'linkCodes/ABCDEFGH'), code()));
    await assertSucceeds(setDoc(doc(as.admin(), 'linkCodes/JKLMNPQR'), code({ uid: 'admin' })));
  });
  it('rejects a code for someone else, with extra fields, a wrong id length, or a far-future expiry', async () => {
    await assertFails(setDoc(doc(as.a(), 'linkCodes/BCDEFGHJ'), code({ uid: 'memberB' })));
    await assertFails(setDoc(doc(as.a(), 'linkCodes/CDEFGHJK'), code({ role: 'admin' })));
    await assertFails(setDoc(doc(as.a(), 'linkCodes/SHORT'), code()));
    await assertFails(setDoc(doc(as.a(), 'linkCodes/DEFGHJKL'), code({ expiresAt: Date.now() + 24 * 3600_000 })));
    await assertFails(setDoc(doc(as.a(), 'linkCodes/EFGHJKLM'), code({ expiresAt: 'soon' })));
  });
  it('rejects signed-out users and people with no profile', async () => {
    await assertFails(setDoc(doc(as.anon(), 'linkCodes/FGHJKLMN'), code()));
    await assertFails(setDoc(doc(env.authenticatedContext('ghost', { email: 'g@example.com' }).firestore(), 'linkCodes/GHJKLMNP'), code({ uid: 'ghost' })));
  });
  it('nobody can read, overwrite or delete a code from the app (the worker uses the Admin SDK)', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => { await setDoc(doc(ctx.firestore(), 'linkCodes/HJKLMNPQ'), code({ uid: 'memberB' })); });
    await assertFails(getDoc(doc(as.b(), 'linkCodes/HJKLMNPQ')));
    await assertFails(setDoc(doc(as.a(), 'linkCodes/HJKLMNPQ'), code()));
    await assertFails(deleteDoc(doc(as.b(), 'linkCodes/HJKLMNPQ')));
    await assertFails(getDoc(doc(as.admin(), 'linkCodes/HJKLMNPQ')));
  });
});
