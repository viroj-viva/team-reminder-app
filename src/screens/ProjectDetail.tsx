import { useRef, useState } from 'react';
import type { Project, StepStatus } from '../model';
import type { StepsApi } from '../data/steps';
import { calcProgress, projectStatus } from '../logic/progress';
import { ProgressRing } from '../components/ProgressRing';
import { StepRow } from '../components/StepRow';
import { PROJECT_STATUS_LABEL } from '../format';

export function ProjectDetail({ project, api, now = new Date() }: { project: Project; api: StepsApi; now?: Date }) {
  const [title, setTitle] = useState('');
  const [justDone, setJustDone] = useState<string | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const percent = calcProgress(api.steps);
  const status = projectStatus(project, api.steps, now);

  const set = (id: string, to: StepStatus, d?: number) => {
    void api.setStatus(id, to, d);
    if (to === 'done') {
      setJustDone(id);
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setJustDone(null), 900);
    }
  };

  return (
    <section>
      <div className="row">
        <ProgressRing percent={percent} size={96} />
        <div>
          <h2 style={{ margin: 0 }}>{project.title}</h2>
          <span className={`badge ${status}`}>{PROJECT_STATUS_LABEL[status]}</span>
        </div>
      </div>
      {project.details && <p className="muted">{project.details}</p>}
      <ul style={{ padding: 0 }} aria-label="ขั้นตอน">
        {[...api.steps].sort((a, b) => a.order - b.order).map((s) => (
          <StepRow key={s.id} step={s} justDone={justDone === s.id} onSetStatus={set} />
        ))}
      </ul>
      <form onSubmit={(e) => { e.preventDefault(); api.add(title); setTitle(''); }}>
        <label className="field">เพิ่มขั้นตอน
          <input value={title} onChange={(e) => setTitle(e.target.value)} />
        </label>
        <button className="btn" type="submit" disabled={!title.trim()}>เพิ่ม</button>
      </form>
    </section>
  );
}
