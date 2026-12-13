import { useState } from 'react';
import type { AppUser, Project } from './model';
import { db } from './firebase';
import { logOut, useAuth } from './auth/firebaseAuth';
import { SignIn } from './auth/SignIn';
import { createInviteDoc, createLinkCodeDoc, deleteProjectWithSteps, renameUnit, seedUnits } from './data/firestore';
import { createProjectDoc, useFirestoreSteps, useLogsByStep, useProjects, useStepsByProject, useUnits } from './data/hooks';
import { MemberHome } from './screens/MemberHome';
import { ProjectDetail } from './screens/ProjectDetail';
import { NewMicroProject } from './screens/NewMicroProject';
import { AdminOverview } from './screens/AdminOverview';
import { AdminProject } from './screens/AdminProject';
import { AssignProject } from './screens/AssignProject';
import { InviteMember } from './screens/InviteMember';
import { UnitsManager } from './screens/UnitsManager';
import { TelegramLink } from './screens/TelegramLink';

type View = { name: 'home' } | { name: 'project'; id: string } | { name: 'new-micro' }
  | { name: 'admin-project'; id: string } | { name: 'assign' } | { name: 'invite' } | { name: 'units' } | { name: 'telegram' };

const newId = () => crypto.randomUUID();

function MemberProject({ user, project, onBack }: { user: AppUser; project: Project; onBack: () => void }) {
  const api = useFirestoreSteps(user, project);
  return <><button className="btn" onClick={onBack}>← กลับ</button><ProjectDetail project={project} api={api} /></>;
}

function AdminProjectView({ user, project, steps, onBack }: { user: AppUser; project: Project; steps: import('./model').Step[]; onBack: () => void }) {
  const logsByStep = useLogsByStep(user, project.id);
  return <><button className="btn" onClick={onBack}>← กลับ</button><AdminProject project={project} steps={steps} logsByStep={logsByStep}
    onDelete={async () => { await deleteProjectWithSteps(db, project.id); onBack(); }} /></>;
}

function Authed({ user }: { user: AppUser }) {
  const isAdmin = user.role === 'admin';
  const [view, setView] = useState<View>({ name: 'home' });
  const [notice, setNotice] = useState('');
  const projects = useProjects(user);
  const { units, loaded } = useUnits();
  const stepsByProject = useStepsByProject(user, projects);
  const home = () => setView({ name: 'home' });
  const find = (id: string) => projects.find((p) => p.id === id);

  const body = (() => {
    if (view.name === 'project') {
      const p = find(view.id);
      return p ? <MemberProject user={user} project={p} onBack={home} /> : null;
    }
    if (view.name === 'new-micro') {
      return <NewMicroProject unitId={user.unitId ?? ''} uid={user.uid} makeId={newId}
        onCreate={async (p) => { await createProjectDoc(db, p); home(); }} />;
    }
    if (view.name === 'admin-project') {
      const p = find(view.id);
      return p ? <AdminProjectView user={user} project={p} steps={stepsByProject[p.id] ?? []} onBack={home} /> : null;
    }
    if (view.name === 'assign') {
      return <AssignProject units={units} adminUid={user.uid} makeId={newId}
        onCreate={async (p) => { await createProjectDoc(db, p); home(); }} />;
    }
    if (view.name === 'invite') {
      return <InviteMember units={units} onInvite={async (inv) => {
        await createInviteDoc(db, inv as import('./model').Invite);
        setNotice(`เชิญ ${inv.emailLower} แล้ว ให้เปิดแอปแล้วกด "รับคำเชิญ" เพื่อตั้งรหัสผ่าน`);
        home();
      }} />;
    }
    if (view.name === 'telegram') {
      return <TelegramLink linked={user.telegramChatId !== undefined} botUsername={import.meta.env.VITE_TELEGRAM_BOT || undefined}
        onCreateCode={() => createLinkCodeDoc(db, user.uid)} />;
    }
    if (view.name === 'units') {
      return <UnitsManager units={units} onRename={(id, name) => renameUnit(db, id, name)} />;
    }
    if (isAdmin) {
      return <>
        {loaded && units.length === 0 && (
          <div className="card">
            <p>ยังไม่มีหน่วยงานในระบบ (ตั้งค่าครั้งแรก)</p>
            <button className="btn primary" onClick={() => void seedUnits(db)}>สร้างหน่วยงาน 18 หน่วย</button>
          </div>
        )}
        <AdminOverview projects={projects} stepsByProject={stepsByProject} units={units}
          onOpen={(id) => setView({ name: 'admin-project', id })} />
        <div className="row">
          <button className="btn" onClick={() => setView({ name: 'assign' })}>+ มอบหมายงาน</button>
          <button className="btn" onClick={() => setView({ name: 'invite' })}>+ เชิญสมาชิก</button>
          <button className="btn" onClick={() => setView({ name: 'units' })}>จัดการหน่วยงาน</button>
        </div>
      </>;
    }
    return <MemberHome projects={projects} stepsByProject={stepsByProject}
      onOpen={(id) => setView({ name: 'project', id })} onNewMicro={() => setView({ name: 'new-micro' })} />;
  })();

  return (
    <>
      <div className="row" style={{ justifyContent: 'space-between', marginBottom: 12 }}>
        <span className="muted" style={{ fontSize: 13 }}>{user.email}{isAdmin ? ' · Admin' : ''}</span>
        <span className="row">
          <button className="btn" onClick={() => setView({ name: 'telegram' })}>
            {user.telegramChatId !== undefined ? 'Telegram ✓' : 'เชื่อม Telegram'}
          </button>
          <button className="btn" onClick={() => void logOut()}>ออกจากระบบ</button>
        </span>
      </div>
      {notice && <p role="status" className="card">{notice}</p>}
      {view.name !== 'home' && !['project', 'admin-project'].includes(view.name) && (
        <button className="btn" onClick={home}>← ยกเลิก</button>
      )}
      {body}
    </>
  );
}

export function App() {
  const auth = useAuth();
  return (
    <main style={{ padding: 20, maxWidth: 520, margin: '0 auto' }}>
      {auth.status === 'loading' && <p className="muted">กำลังโหลด…</p>}
      {auth.status === 'out' && <SignIn />}
      {auth.status === 'no-profile' && (
        <div className="card">
          <p>บัญชี {auth.email} ยังไม่ได้รับสิทธิ์ใช้งาน ให้ติดต่อ Admin เพื่อขอคำเชิญ</p>
          <button className="btn" onClick={() => void logOut()}>ออกจากระบบ</button>
        </div>
      )}
      {auth.status === 'in' && <Authed user={auth.user} />}
    </main>
  );
}
