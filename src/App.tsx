import { useState } from 'react';
import type { Project } from './model';
import { buildUnits } from './units';
import { demoLogs, demoProjects, demoSteps } from './demo';
import { useMemorySteps } from './data/steps';
import { MemberHome } from './screens/MemberHome';
import { ProjectDetail } from './screens/ProjectDetail';
import { NewMicroProject } from './screens/NewMicroProject';
import { AdminOverview } from './screens/AdminOverview';
import { AdminProject } from './screens/AdminProject';
import { AssignProject } from './screens/AssignProject';
import { InviteMember } from './screens/InviteMember';

type View = { name: 'home' } | { name: 'project'; id: string } | { name: 'new-micro' }
  | { name: 'admin' } | { name: 'admin-project'; id: string } | { name: 'assign' } | { name: 'invite' };

const units = buildUnits();

function MemberProject({ project, onBack }: { project: Project; onBack: () => void }) {
  const api = useMemorySteps({ projectId: project.id, unitId: project.unitId, uid: 'demo-member',
    initial: demoSteps.filter((s) => s.projectId === project.id) });
  return <><button className="btn" onClick={onBack}>← กลับ</button><ProjectDetail project={project} api={api} /></>;
}

/** Preview shell with sample data. Real login and Firestore wiring come in later tasks. */
export function App() {
  const [mode, setMode] = useState<'member' | 'admin'>(location.pathname === '/admin' ? 'admin' : 'member');
  const [view, setView] = useState<View>(mode === 'admin' ? { name: 'admin' } : { name: 'home' });
  const [projects, setProjects] = useState<Project[]>(demoProjects);
  const stepsByProject = Object.fromEntries(projects.map((p) => [p.id, demoSteps.filter((s) => s.projectId === p.id)]));
  const mine = projects.filter((p) => p.unitId === 'branch-05');
  const go = (m: 'member' | 'admin') => { setMode(m); setView(m === 'admin' ? { name: 'admin' } : { name: 'home' }); };
  const find = (id: string) => projects.find((p) => p.id === id)!;

  return (
    <main style={{ padding: 20, maxWidth: 520, margin: '0 auto' }}>
      <div className="row" role="group" aria-label="มุมมองตัวอย่าง" style={{ marginBottom: 12 }}>
        <span className="muted">ตัวอย่าง:</span>
        <button className="btn" aria-pressed={mode === 'member'} onClick={() => go('member')}>สมาชิก (สาขา 05)</button>
        <button className="btn" aria-pressed={mode === 'admin'} onClick={() => go('admin')}>Admin</button>
      </div>
      {view.name === 'home' && <MemberHome projects={mine} stepsByProject={stepsByProject}
        onOpen={(id) => setView({ name: 'project', id })} onNewMicro={() => setView({ name: 'new-micro' })} />}
      {view.name === 'project' && <MemberProject project={find(view.id)} onBack={() => setView({ name: 'home' })} />}
      {view.name === 'new-micro' && <NewMicroProject unitId="branch-05" uid="demo-member"
        onCreate={(p) => { setProjects([...projects, p]); setView({ name: 'home' }); }} />}
      {view.name === 'admin' && <>
        <AdminOverview projects={projects} stepsByProject={stepsByProject} units={units} onOpen={(id) => setView({ name: 'admin-project', id })} />
        <div className="row"><button className="btn" onClick={() => setView({ name: 'assign' })}>+ มอบหมายงาน</button>
          <button className="btn" onClick={() => setView({ name: 'invite' })}>+ เชิญสมาชิก</button></div></>}
      {view.name === 'admin-project' && <><button className="btn" onClick={() => setView({ name: 'admin' })}>← กลับ</button>
        <AdminProject project={find(view.id)} steps={stepsByProject[view.id] ?? []} logsByStep={demoLogs} /></>}
      {view.name === 'assign' && <AssignProject units={units} adminUid="demo-admin"
        onCreate={(p) => { setProjects([...projects, p]); setView({ name: 'admin' }); }} />}
      {view.name === 'invite' && <InviteMember units={units} onInvite={() => setView({ name: 'admin' })} />}
    </main>
  );
}
