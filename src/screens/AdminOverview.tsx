import { useState } from 'react';
import type { Project, Step, Unit } from '../model';
import { calcProgress, projectStatus } from '../logic/progress';
import { ProgressRing } from '../components/ProgressRing';
import { PROJECT_STATUS_LABEL } from '../format';

export function AdminOverview({ projects, stepsByProject, units, now = new Date(), onOpen }: {
  projects: Project[];
  stepsByProject: Record<string, Step[]>;
  units: Unit[];
  now?: Date;
  onOpen: (projectId: string) => void;
}) {
  const [unitId, setUnitId] = useState('');
  const shown = projects
    .filter((p) => !unitId || p.unitId === unitId)
    .map((p) => {
      const steps = stepsByProject[p.id] ?? [];
      return { p, percent: calcProgress(steps), status: projectStatus(p, steps, now) };
    });
  const overall = shown.length === 0 ? 0 : Math.round(shown.reduce((a, r) => a + r.percent, 0) / shown.length);
  const count = (s: 'done' | 'late' | 'on_track') => shown.filter((r) => r.status === s).length;
  const unitName = (id: string) => units.find((u) => u.id === id)?.name ?? id;

  return (
    <section>
      <h1 style={{ fontSize: 22 }}>ภาพรวมทุก project</h1>
      <label className="field">หน่วยงาน
        <select value={unitId} onChange={(e) => setUnitId(e.target.value)}>
          <option value="">ทุกหน่วย</option>
          {units.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
        </select>
      </label>
      <div className="card row">
        <ProgressRing percent={overall} size={88} />
        <div>
          <div>ความคืบหน้ารวม</div>
          <div className="muted" role="status">
            ล่าช้า {count('late')} · ตามแผน {count('on_track')} · เสร็จแล้ว {count('done')}
          </div>
        </div>
      </div>
      {shown.length === 0 && <p className="muted">ไม่มี project</p>}
      {shown.map(({ p, percent, status }) => (
        <button key={p.id} type="button" className="card row" style={{ width: '100%', textAlign: 'left', cursor: 'pointer' }}
          onClick={() => onOpen(p.id)}>
          <ProgressRing percent={percent} size={56} />
          <div>
            <div>{p.title}</div>
            <div className="muted" style={{ fontSize: 13 }}>{unitName(p.unitId)}</div>
            <span className={`badge ${status}`}>{PROJECT_STATUS_LABEL[status]}</span>
          </div>
        </button>
      ))}
    </section>
  );
}
