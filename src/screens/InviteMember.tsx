import { useState } from 'react';
import type { Invite, Unit } from '../model';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** createInvite is injected; the Firestore-backed version arrives with login (Task 4). */
export function InviteMember({ units, onInvite }: {
  units: Unit[];
  onInvite: (invite: Pick<Invite, 'emailLower' | 'unitId' | 'role'>) => void;
}) {
  const [email, setEmail] = useState('');
  const [unitId, setUnitId] = useState('');
  const emailOk = EMAIL.test(email.trim());
  const ok = emailOk && unitId !== '';
  return (
    <form onSubmit={(e) => {
      e.preventDefault();
      if (!ok) return;
      onInvite({ emailLower: email.trim().toLowerCase(), unitId, role: 'member' });
      setEmail('');
    }}>
      <label className="field">อีเมลสมาชิก<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
      {email !== '' && !emailOk && <p className="err" role="alert">อีเมลไม่ถูกต้อง</p>}
      <label className="field">หน่วยงาน (1 คน อยู่ได้หน่วยเดียว)
        <select value={unitId} onChange={(e) => setUnitId(e.target.value)}>
          <option value="">เลือกหน่วย</option>
          {units.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
        </select>
      </label>
      <button className="btn primary" type="submit" disabled={!ok}>ส่งคำเชิญ</button>
    </form>
  );
}
