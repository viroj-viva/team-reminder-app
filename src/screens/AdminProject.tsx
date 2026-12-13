import { useState } from 'react';
import type { Project, Step, StepLog } from '../model';
import { calcProgress } from '../logic/progress';
import { stepDurations } from '../logic/stepTime';
import { ProgressRing } from '../components/ProgressRing';
import { formatDuration as fmt, STATUS_GLYPH, STATUS_LABEL } from '../format';

/** Zero time shows a dash so untouched steps stay readable on a phone. */
const formatDuration = (ms: number) => (ms === 0 ? '–' : fmt(ms));

/** Delete with a second confirmation. The button exists only when the caller (Admin view) passes onDelete. */
function DeleteProject({ onDelete }: { onDelete: () => Promise<void> }) {
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  if (!asking) return <button className="btn" onClick={() => setAsking(true)}>ลบโปรเจกต์</button>;
  const confirm = async () => {
    if (busy) return;
    setBusy(true); setFailed(false);
    try { await onDelete(); } catch { setFailed(true); setBusy(false); }
  };
  return (
    <div role="alert">
      <p>{failed ? 'ลบไม่สำเร็จ ลองใหม่อีกครั้ง' : 'ลบโปรเจกต์นี้และทุกขั้นตอน ย้อนกลับไม่ได้'}</p>
      <button className="btn primary" onClick={confirm} disabled={busy}>ยืนยันลบ</button>{' '}
      <button className="btn" onClick={() => { setAsking(false); setFailed(false); }} disabled={busy}>ยกเลิก</button>
    </div>
  );
}

export function AdminProject({ project, steps, logsByStep, now = new Date(), onDelete }: {
  project: Project;
  steps: Step[];
  logsByStep: Record<string, StepLog[]>;
  now?: Date;
  onDelete?: () => Promise<void>;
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
      {onDelete && <DeleteProject onDelete={onDelete} />}
    </section>
  );
}
