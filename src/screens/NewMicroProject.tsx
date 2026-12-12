import { useState } from 'react';
import type { Project } from '../model';
import { endOfBangkokDay } from '../format';

export function NewMicroProject({ unitId, uid, onCreate, now = () => new Date(), makeId = () => `micro-${Date.now()}` }: {
  unitId: string; uid: string;
  onCreate: (p: Project) => void;
  now?: () => Date; makeId?: () => string;
}) {
  const [title, setTitle] = useState('');
  const [due, setDue] = useState('');
  const [details, setDetails] = useState('');
  const ok = title.trim() !== '' && due !== '';
  return (
    <form onSubmit={(e) => {
      e.preventDefault();
      if (!ok) return;
      onCreate({ id: makeId(), title: title.trim(), kind: 'micro', unitId, createdBy: uid,
        dueAt: endOfBangkokDay(due), details: details.trim(), createdAt: now() });
    }}>
      <label className="field">ชื่องาน<input value={title} onChange={(e) => setTitle(e.target.value)} /></label>
      <label className="field">วันครบกำหนด<input type="date" value={due} onChange={(e) => setDue(e.target.value)} /></label>
      <label className="field">รายละเอียด<textarea value={details} onChange={(e) => setDetails(e.target.value)} /></label>
      <button className="btn primary" type="submit" disabled={!ok}>สร้าง</button>
    </form>
  );
}
