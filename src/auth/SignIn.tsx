import { useState } from 'react';
import { acceptInvite, sendReset } from './auth';
import { firebaseAuthDeps, signIn } from './firebaseAuth';

type Mode = 'signin' | 'invite' | 'reset';

const friendly = (e: unknown): string => {
  const code = (e as { code?: string }).code ?? '';
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') return 'อีเมลหรือรหัสผ่านไม่ถูกต้อง';
  if (code === 'auth/email-already-in-use') return 'อีเมลนี้มีบัญชีอยู่แล้ว ให้ใช้ "เข้าสู่ระบบ" หรือ "ลืมรหัสผ่าน"';
  if (code === 'auth/too-many-requests') return 'ลองหลายครั้งเกินไป รอสักครู่แล้วลองใหม่';
  if (code === 'auth/weak-password') return 'รหัสผ่านต้องมีอย่างน้อย 8 ตัวอักษร';
  return e instanceof Error && !code ? e.message : 'เกิดข้อผิดพลาด ลองใหม่อีกครั้ง';
};

export function SignIn() {
  const [mode, setMode] = useState<Mode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setMsg('');
    try {
      if (mode === 'signin') await signIn(email, password);
      else if (mode === 'invite') await acceptInvite(firebaseAuthDeps, email, password);
      else { await sendReset(firebaseAuthDeps, email); setMsg('ส่งลิงก์ตั้งรหัสผ่านใหม่ไปที่อีเมลแล้ว (ดูในกล่องจดหมายขยะด้วย)'); }
    } catch (err) { setMsg(friendly(err)); } finally { setBusy(false); }
  };

  const title = { signin: 'เข้าสู่ระบบ', invite: 'รับคำเชิญ ตั้งรหัสผ่าน', reset: 'ลืมรหัสผ่าน' }[mode];
  return (
    <form onSubmit={submit} className="card">
      <h1 style={{ fontSize: 22, marginTop: 0 }}>{title}</h1>
      <label className="field">อีเมล
        <input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
      </label>
      {mode !== 'reset' && (
        <label className="field">{mode === 'invite' ? 'ตั้งรหัสผ่าน (อย่างน้อย 8 ตัว)' : 'รหัสผ่าน'}
          <input type="password" autoComplete={mode === 'invite' ? 'new-password' : 'current-password'}
            value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
      )}
      {msg && <p className="err" role="alert">{msg}</p>}
      <button className="btn primary" type="submit" disabled={busy || !email || (mode !== 'reset' && !password)}>{title}</button>
      <div className="row" style={{ marginTop: 12, flexWrap: 'wrap' }}>
        {mode !== 'signin' && <button type="button" className="btn" onClick={() => { setMode('signin'); setMsg(''); }}>เข้าสู่ระบบ</button>}
        {mode !== 'invite' && <button type="button" className="btn" onClick={() => { setMode('invite'); setMsg(''); }}>รับคำเชิญ</button>}
        {mode !== 'reset' && <button type="button" className="btn" onClick={() => { setMode('reset'); setMsg(''); }}>ลืมรหัสผ่าน</button>}
      </div>
    </form>
  );
}
