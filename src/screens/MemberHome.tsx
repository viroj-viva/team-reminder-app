import type { Project, Step } from '../model';
import { calcProgress, projectStatus } from '../logic/progress';
import { ProgressRing } from '../components/ProgressRing';
import { PROJECT_STATUS_LABEL } from '../format';

const rank = { late: 0, on_track: 1, done: 2 } as const;

export function MemberHome({ projects, stepsByProject, now = new Date(), onOpen, onNewMicro }: {
  projects: Project[];
  stepsByProject: Record<string, Step[]>;
  now?: Date;
  onOpen: (projectId: string) => void;
  onNewMicro: () => void;
}) {
  const rows = projects
    .map((p) => {
      const steps = stepsByProject[p.id] ?? [];
      return { p, percent: calcProgress(steps), status: projectStatus(p, steps, now) };
    })
    .sort((a, b) => rank[a.status] - rank[b.status] || a.p.dueAt.getTime() - b.p.dueAt.getTime());
  return (
    <section>
      <h1 style={{ fontSize: 22 }}>งานของฉัน</h1>
      {rows.length === 0 && <p className="muted">ยังไม่มีงาน</p>}
      {rows.map(({ p, percent, status }) => (
        <button key={p.id} type="button" className="card row" style={{ width: '100%', textAlign: 'left', cursor: 'pointer' }}
          onClick={() => onOpen(p.id)}>
          <ProgressRing percent={percent} />
          <div>
            <div>{p.title}</div>
            <div className="muted" style={{ fontSize: 13 }}>
              {p.kind === 'micro' ? 'Micro project · ' : ''}ครบกำหนด {p.dueAt.toLocaleDateString('th-TH', { timeZone: 'Asia/Bangkok' })}
            </div>
            <span className={`badge ${status}`}>{PROJECT_STATUS_LABEL[status]}</span>
          </div>
        </button>
      ))}
      <button type="button" className="btn primary" onClick={onNewMicro}>+ Micro project</button>
    </section>
  );
}
