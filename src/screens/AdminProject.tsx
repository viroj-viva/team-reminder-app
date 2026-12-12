import type { Project, Step, StepLog } from '../model';
import { calcProgress } from '../logic/progress';
import { stepDurations } from '../logic/stepTime';
import { ProgressRing } from '../components/ProgressRing';
import { formatDuration as fmt, STATUS_GLYPH, STATUS_LABEL } from '../format';

/** Zero time shows a dash so untouched steps stay readable on a phone. */
const formatDuration = (ms: number) => (ms === 0 ? '–' : fmt(ms));

export function AdminProject({ project, steps, logsByStep, now = new Date() }: {
  project: Project;
  steps: Step[];
  logsByStep: Record<string, StepLog[]>;
  now?: Date;
}) {
  const ordered = [...steps].sort((a, b) => a.order - b.order);
  const rows = ordered.map((s) => ({ s, d: stepDurations(logsByStep[s.id] ?? [], now) }));
  const total = rows.reduce((a, r) => a + r.d.totalMs, 0);
  return (
    <section>
      <div className="row">
        <ProgressRing percent={calcProgress(steps)} size={96} />
        <div>
          <h2 style={{ margin: 0 }}>{project.title}</h2>
          <div className="muted">เวลารวมทุกขั้นตอน {formatDuration(total)}</div>
        </div>
      </div>
      <table className="times">
        <thead>
          <tr><th>ขั้นตอน</th><th>สถานะ</th><th>กำลังทำ</th><th>รอ</th><th>รวม</th></tr>
        </thead>
        <tbody>
          {rows.map(({ s, d }) => (
            <tr key={s.id}>
              <td>{s.title}</td>
              <td><span aria-hidden>{STATUS_GLYPH[s.status]}</span> {STATUS_LABEL[s.status]}</td>
              <td>{formatDuration(d.workingMs)}</td>
              <td>{formatDuration(d.waitingMs)}</td>
              <td>{formatDuration(d.totalMs)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
