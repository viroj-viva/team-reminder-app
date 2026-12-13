// Checks that the app's real Firestore queries and writes are accepted by firestore.rules (and the wrong ones are not).
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, getDoc, getDocs, setDoc } from 'firebase/firestore';
import {
  createInviteDoc, createLinkCodeDoc, createProjectDoc, createStepDoc, deleteProjectWithSteps, logsQuery, projectsQuery, renameUnit, saveStepWrite, seedUnits,
  stepsCollection, stepsQuery, toLog, toProject, toStep,
} from '../src/data/firestore';
import { applyStatusChange } from '../src/data/steps';
import type { AppUser, Project, Step } from '../src/model';

let env: RulesTestEnvironment;
const admin: AppUser = { uid: 'admin', email: 'viroj@petloverscentre.com', role: 'admin', unitId: null };
const memberA: AppUser = { uid: 'mA', email: 'a@x.com', role: 'member', unitId: 'branch-01' };
const memberB: AppUser = { uid: 'mB', email: 'b@x.com', role: 'member', unitId: 'branch-02' };
const ctx = (u: AppUser) => env.authenticatedContext(u.uid, { email: u.email }).firestore();
const d = (s: string) => new Date(s);

const project = (over: Partial<Project> = {}): Project => ({
  id: 'pA', title: 'งาน', kind: 'assigned', unitId: 'branch-01', createdBy: 'admin',
  dueAt: d('2027-02-01T16:59:59Z'), details: '', createdAt: d('2026-12-20T03:00:00Z'), ...over,
});
const step = (over: Partial<Step> = {}): Step => ({
  id: 's1', projectId: 'pA', unitId: 'branch-01', title: 'ขั้น', order: 1, status: 'not_started',
  followupDays: null, statusSince: d('2026-12-20T03:00:00Z'), createdAt: d('2026-12-20T03:00:00Z'), ...over,
});

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'data-test', firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 },
  });
  await env.withSecurityRulesDisabled(async (c) => {
    const db = c.firestore();
    for (const u of [admin, memberA, memberB]) await setDoc(doc(db, 'users', u.uid), u);
  });
});
afterAll(async () => { await env.cleanup(); });

describe('app data layer vs rules', () => {
  it('Admin creates an assigned project and a step; round-trips through the converters', async () => {
    await assertSucceeds(createProjectDoc(ctx(admin), project()));
    await assertSucceeds(createProjectDoc(ctx(admin), project({ id: 'pB', unitId: 'branch-02' })));
    await assertSucceeds(createStepDoc(ctx(admin), step()));
    const snap = await getDocs(stepsCollection(ctx(admin), 'pA'));
    expect(toStep(snap.docs[0].id, snap.docs[0].data())).toEqual(step());
  });

  it('a member\'s projects query returns only their unit; Admin sees all', async () => {
    const mine = await assertSucceeds(getDocs(projectsQuery(ctx(memberA), memberA)));
    expect(mine.docs.map((x) => toProject(x.id, x.data()).id)).toEqual(['pA']);
    const all = await assertSucceeds(getDocs(projectsQuery(ctx(admin), admin)));
    expect(all.size).toBe(2);
  });

  it('a member cannot run the unfiltered projects query', async () => {
    // Same query an Admin would run (no unit filter), but signed in as a member.
    await assertFails(getDocs(projectsQuery(ctx(memberA), admin)));
  });

  it('a member creates a micro project in their own unit, not in another', async () => {
    await assertSucceeds(createProjectDoc(ctx(memberA), project({ id: 'mA1', kind: 'micro', createdBy: 'mA' })));
    await assertFails(createProjectDoc(ctx(memberA), project({ id: 'mA2', kind: 'micro', createdBy: 'mA', unitId: 'branch-02' })));
    await assertFails(createProjectDoc(ctx(memberA), project({ id: 'mA3', kind: 'assigned', createdBy: 'mA' })));
  });

  it('a status change (step + log in one batch) is accepted for a member of that unit', async () => {
    const w = applyStatusChange(step(), 'done', undefined, 'mA', d('2026-12-21T03:00:00Z'), 'log1')!;
    await assertSucceeds(saveStepWrite(ctx(memberA), w));
    const snap = await assertSucceeds(getDocs(stepsQuery(ctx(memberA), memberA, 'pA')));
    expect(toStep(snap.docs[0].id, snap.docs[0].data()).status).toBe('done');
    // An unfiltered list of steps is rejected for a member (rules cannot prove it is limited to their unit).
    await assertFails(getDocs(stepsCollection(ctx(memberA), 'pA')));
  });

  it('another unit cannot change that step or write a log for it', async () => {
    const w = applyStatusChange(step(), 'in_progress', undefined, 'mB', d('2026-12-22T03:00:00Z'), 'log2')!;
    await assertFails(saveStepWrite(ctx(memberB), w));
  });

  it('logs: member query filtered by unit works; Admin by project works; the log round-trips', async () => {
    const m = await assertSucceeds(getDocs(logsQuery(ctx(memberA), memberA, 'pA')));
    expect(m.size).toBe(1);
    expect(toLog(m.docs[0].id, m.docs[0].data())).toMatchObject({ stepId: 's1', from: 'not_started', to: 'done', by: 'mA' });
    await assertSucceeds(getDocs(logsQuery(ctx(admin), admin, 'pA')));
  });

  it('only Admin can create invites and seed units', async () => {
    await assertSucceeds(createInviteDoc(ctx(admin), { emailLower: 'n@x.com', unitId: 'sales', role: 'member' }));
    await assertFails(createInviteDoc(ctx(memberA), { emailLower: 'q@x.com', unitId: 'sales', role: 'member' }));
    await assertSucceeds(seedUnits(ctx(admin)));
    await assertFails(seedUnits(ctx(memberA)));
  });

  it('only Admin can rename a unit, and the project that points at it is untouched', async () => {
    await assertSucceeds(renameUnit(ctx(admin), 'branch-01', 'CTEX'));
    await assertFails(renameUnit(ctx(memberA), 'branch-01', 'HACK'));
    const mine = await assertSucceeds(getDocs(projectsQuery(ctx(memberA), memberA)));
    expect(mine.docs.some((x) => toProject(x.id, x.data()).unitId === 'branch-01')).toBe(true);
  });

  it('a member gets a link code that is stored for their own uid only', async () => {
    const code = await assertSucceeds(createLinkCodeDoc(ctx(memberA), 'mA'));
    expect(code).toMatch(/^[A-HJ-NP-Z2-9]{8}$/);
    await env.withSecurityRulesDisabled(async (c) => {
      const snap = await getDoc(doc(c.firestore(), 'linkCodes', code));
      expect(snap.data()?.uid).toBe('mA');
    });
    await assertFails(createLinkCodeDoc(ctx(memberA), 'mB'));
  });

  it('Admin deletes a project together with all its steps; a member cannot', async () => {
    await env.withSecurityRulesDisabled(async (c) => {
      const db = c.firestore();
      await createProjectDoc(db, project({ id: 'pDel' }));
      await createStepDoc(db, step({ id: 'd1', projectId: 'pDel' }));
      await createStepDoc(db, step({ id: 'd2', projectId: 'pDel', order: 2 }));
      await createProjectDoc(db, project({ id: 'pKeep' }));
      await createStepDoc(db, step({ id: 'k1', projectId: 'pKeep' }));
    });
    await assertFails(deleteProjectWithSteps(ctx(memberA), 'pDel'));
    await assertSucceeds(deleteProjectWithSteps(ctx(admin), 'pDel'));
    await env.withSecurityRulesDisabled(async (c) => {
      const db = c.firestore();
      expect((await getDoc(doc(db, 'projects', 'pDel'))).exists()).toBe(false);
      expect((await getDocs(stepsCollection(db, 'pDel'))).size).toBe(0);
      expect((await getDoc(doc(db, 'projects', 'pKeep'))).exists()).toBe(true);
      expect((await getDocs(stepsCollection(db, 'pKeep'))).size).toBe(1);
    });
  });
});
