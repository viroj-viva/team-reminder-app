import {
  collection, doc, getDocs, query, setDoc, Timestamp, updateDoc, where, writeBatch,
  type DocumentData, type Firestore, type Query,
} from 'firebase/firestore';
import type { AppUser, Invite, Project, Step, StepLog, Unit } from '../model';
import type { StepWrite } from './steps';
import { buildUnits, sortUnits } from '../units';
import { generateLinkCode, LINK_TTL_MS } from '../logic/linkCode';

const toDate = (v: unknown): Date => (v instanceof Timestamp ? v.toDate() : new Date(v as string));

export const toProject = (id: string, d: DocumentData): Project => ({
  id, title: d.title, kind: d.kind, unitId: d.unitId, createdBy: d.createdBy,
  dueAt: toDate(d.dueAt), details: d.details ?? '', createdAt: toDate(d.createdAt),
});
export const toStep = (id: string, d: DocumentData): Step => ({
  id, projectId: d.projectId, unitId: d.unitId, title: d.title, order: d.order, status: d.status,
  followupDays: d.followupDays ?? null, statusSince: toDate(d.statusSince), createdAt: toDate(d.createdAt),
});
export const toLog = (id: string, d: DocumentData): StepLog => ({
  id, stepId: d.stepId, projectId: d.projectId, unitId: d.unitId, from: d.from ?? null, to: d.to, at: toDate(d.at), by: d.by,
});

const stepData = (s: Step): DocumentData => ({
  projectId: s.projectId, unitId: s.unitId, title: s.title, order: s.order, status: s.status,
  followupDays: s.followupDays, statusSince: Timestamp.fromDate(s.statusSince), createdAt: Timestamp.fromDate(s.createdAt),
});

/** Admin reads every project; a member must filter by their own unit or Firestore rules reject the query. */
export function projectsQuery(db: Firestore, user: AppUser): Query {
  const c = collection(db, 'projects');
  return user.role === 'admin' ? query(c) : query(c, where('unitId', '==', user.unitId));
}
export const stepsCollection = (db: Firestore, projectId: string) => collection(db, 'projects', projectId, 'steps');

/** Steps of one project. A member's query must be filtered by their unit, or the rules reject the whole list. */
export function stepsQuery(db: Firestore, user: AppUser, projectId: string): Query {
  const c = stepsCollection(db, projectId);
  return user.role === 'admin' ? query(c) : query(c, where('unitId', '==', user.unitId));
}

/** Step logs: Admin by project; a member must also filter by their own unit. */
export function logsQuery(db: Firestore, user: AppUser, projectId: string): Query {
  const c = collection(db, 'stepLogs');
  return user.role === 'admin'
    ? query(c, where('projectId', '==', projectId))
    : query(c, where('unitId', '==', user.unitId), where('projectId', '==', projectId));
}

/** One batch: the step update and its single log entry succeed or fail together. */
export async function saveStepWrite(db: Firestore, w: StepWrite): Promise<void> {
  const batch = writeBatch(db);
  batch.set(doc(db, 'projects', w.step.projectId, 'steps', w.step.id), stepData(w.step));
  if (w.log) {
    const l = w.log;
    batch.set(doc(db, 'stepLogs', l.id), {
      stepId: l.stepId, projectId: l.projectId, unitId: l.unitId, from: l.from, to: l.to, at: Timestamp.fromDate(l.at), by: l.by,
    });
  }
  await batch.commit();
}

export async function createStepDoc(db: Firestore, s: Step): Promise<void> {
  await setDoc(doc(db, 'projects', s.projectId, 'steps', s.id), stepData(s));
}

export async function createProjectDoc(db: Firestore, p: Project): Promise<void> {
  await setDoc(doc(db, 'projects', p.id), {
    title: p.title, kind: p.kind, unitId: p.unitId, createdBy: p.createdBy,
    dueAt: Timestamp.fromDate(p.dueAt), details: p.details, createdAt: Timestamp.fromDate(p.createdAt),
  });
}

/** Admin deletes a project and all of its steps in one batch (a project's steps are a sub-collection and are not removed with it).
 *  Step logs are append-only by design and stay behind; nothing lists them once the project is gone. */
export async function deleteProjectWithSteps(db: Firestore, projectId: string): Promise<void> {
  const steps = await getDocs(stepsCollection(db, projectId));
  const batch = writeBatch(db);
  steps.docs.forEach((s) => batch.delete(s.ref));
  batch.delete(doc(db, 'projects', projectId));
  await batch.commit();
}

export async function createInviteDoc(db: Firestore, invite: Invite): Promise<void> {
  await setDoc(doc(db, 'invites', invite.emailLower), invite);
}

/** One-time setup run by an Admin from the app: writes the 19 units (safe to repeat). */
export async function seedUnits(db: Firestore): Promise<void> {
  const batch = writeBatch(db);
  for (const u of buildUnits()) batch.set(doc(db, 'units', u.id), { name: u.name, kind: u.kind }, { merge: true });
  await batch.commit();
}

/** Admin renames a unit. The id never changes, so projects, users and invites keep pointing at it. */
export async function renameUnit(db: Firestore, unitId: string, name: string): Promise<void> {
  await updateDoc(doc(db, 'units', unitId), { name });
}

export async function loadUnits(db: Firestore): Promise<Unit[]> {
  return sortUnits((await getDocs(collection(db, 'units'))).docs
    .map((d) => ({ id: d.id, name: d.data().name, kind: d.data().kind }) as Unit));
}

/** The member asks for a one-time Telegram link code; the worker consumes it when the bot receives it. */
export async function createLinkCodeDoc(
  db: Firestore, uid: string, now: Date = new Date(), rand: () => number = secureRandom,
): Promise<string> {
  const code = generateLinkCode(rand);
  await setDoc(doc(db, 'linkCodes', code), { uid, expiresAt: now.getTime() + LINK_TTL_MS });
  return code;
}

const secureRandom = () => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;
