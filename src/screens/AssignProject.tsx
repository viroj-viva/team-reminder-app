import { useState } from 'react';
import type { Project, Unit } from '../model';
import { endOfBangkokDay } from '../format';

export function AssignProject({ units, adminUid, onCreate, now = () => new Date(), makeId = () => `proj-${Date.now()}` }: {
  units: Unit[]; adminUid: string;
  onCreate: (p: Project) => void;
  now?: () => Date; makeId?: () => string;
}) {
  const [title, setTitle] = useState('');
  const [unitId, setUnitId] = useState('');
  const [due, setDue] = useState('');
  const ok = title.trim() !== '' && unitId !== '' && due !== '';
  return (
    <form onSubmit={(e) => {
      e.preventDefault();
      if (!ok) return;
      onCreate({ id: makeId(), title: title.trim(), kind: 'assigned', unitId, createdBy: adminUid,
        dueAt: endOfBangkokDay(due), details: '', createdAt: now() });
    }}>
      <label className="field">ชื่องาน<input value={title} onChange={(e) => setTitle(e.target.value)} /></label>
      <label className="field">มอบหมายให้หน่วย
        <select value={unitId} onChange={(e) => setUnitId(e.target.value)}>
          <option value="">เลือกหน่วย</option>
          {units.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
        </select>
      </label>
      <label className="field">วันครบกำหนด<input type="date" value={due} onChange={(e) => setDue(e.target.value)} /></label>
      <button className="btn primary" type="submit" disabled={!ok}>มอบหมาย</button>
    </form>
  );
}
