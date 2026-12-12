import type { Project, Step } from '../model';

export function calcProgress(steps: Step[]): number {
  if (steps.length === 0) return 0;
  const done = steps.filter((s) => s.status === 'done').length;
  return Math.round((done / steps.length) * 100);
}

export function projectStatus(project: Project, steps: Step[], now: Date): 'done' | 'late' | 'on_track' {
  if (steps.length > 0 && steps.every((s) => s.status === 'done')) return 'done';
  return now.getTime() > project.dueAt.getTime() ? 'late' : 'on_track';
}
