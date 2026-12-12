import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { collection, doc, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase';
import type { AppUser, Project, Step, StepLog, Unit } from '../model';
import {
  createProjectDoc, createStepDoc, logsQuery, projectsQuery, saveStepWrite, stepsQuery, toLog, toProject, toStep,
} from './firestore';
import { sortUnits } from '../units';
import { applyStatusChange, type StepsApi } from './steps';
import type { StepStatus } from '../model';

export function useProjects(user: AppUser): Project[] {
  const [list, setList] = useState<Project[]>([]);
  useEffect(() => onSnapshot(projectsQuery(db, user), (s) => setList(s.docs.map((d) => toProject(d.id, d.data())))), [user]);
  return list;
}

export function useUnits(): { units: Unit[]; loaded: boolean } {
  const [state, setState] = useState<{ units: Unit[]; loaded: boolean }>({ units: [], loaded: false });
  useEffect(() => onSnapshot(collection(db, 'units'), (s) => setState({
    loaded: true,
    units: sortUnits(s.docs.map((d) => ({ id: d.id, name: d.data().name, kind: d.data().kind }) as Unit)),
  })), []);
  return state;
}

/** Steps of every given project, keyed by project id. */
export function useStepsByProject(user: AppUser, projects: Project[]): Record<string, Step[]> {
  const [by, setBy] = useState<Record<string, Step[]>>({});
  const key = projects.map((p) => p.id).join(',');
  useEffect(() => {
    const unsubs = key === '' ? [] : key.split(',').map((pid) =>
      onSnapshot(stepsQuery(db, user, pid), (s) => setBy((cur) => ({ ...cur, [pid]: s.docs.map((d) => toStep(d.id, d.data())) }))));
    return () => unsubs.forEach((u) => u());
  }, [user, key]);
  return by;
}

export function useLogsByStep(user: AppUser, projectId: string): Record<string, StepLog[]> {
  const [logs, setLogs] = useState<StepLog[]>([]);
  useEffect(() => onSnapshot(logsQuery(db, user, projectId), (s) => setLogs(s.docs.map((d) => toLog(d.id, d.data())))), [user, projectId]);
  return useMemo(() => {
    const out: Record<string, StepLog[]> = {};
    for (const l of logs) (out[l.stepId] ??= []).push(l);
    return out;
  }, [logs]);
}

/** Firestore-backed StepsApi for one project (same shape as the in-memory one used in tests). */
export function useFirestoreSteps(user: AppUser, project: Project): StepsApi {
  const [steps, setSteps] = useState<Step[]>([]);
  const ref = useRef<Step[]>([]);
  ref.current = steps;
  useEffect(() => onSnapshot(stepsQuery(db, user, project.id), (s) => setSteps(s.docs.map((d) => toStep(d.id, d.data())))), [user, project.id]);

  const add = useCallback((title: string) => {
    const t = title.trim();
    if (!t) return;
    const at = new Date();
    const order = ref.current.reduce((m, s) => Math.max(m, s.order), 0) + 1;
    void createStepDoc(db, {
      id: crypto.randomUUID(), projectId: project.id, unitId: project.unitId, title: t, order,
      status: 'not_started', followupDays: null, statusSince: at, createdAt: at,
    });
  }, [project.id, project.unitId]);

  const setStatus = useCallback(async (id: string, to: StepStatus, followupDays?: number) => {
    const cur = ref.current.find((s) => s.id === id);
    if (!cur) return;
    const w = applyStatusChange(cur, to, followupDays, user.uid, new Date(), crypto.randomUUID());
    if (w) await saveStepWrite(db, w);
  }, [user.uid]);

  return { steps, logs: [], add, setStatus };
}

export { createProjectDoc };
export const userDocRef = (uid: string) => doc(db, 'users', uid);
