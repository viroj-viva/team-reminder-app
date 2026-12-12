import { useState } from 'react';
import type { Unit } from '../model';

export const UNIT_NAME_MAX = 40;

/** Validates a new unit name against the other units. Returns an error text, or null if fine. */
export function unitNameError(name: string, unitId: string, units: Unit[]): string | null {
  const n = name.trim();
  if (n === '') return 'ชื่อห้ามว่าง';
  if (n.length > UNIT_NAME_MAX) return `ชื่อยาวเกิน ${UNIT_NAME_MAX} ตัวอักษร`;
  if (units.some((u) => u.id !== unitId && u.name.trim().toLowerCase() === n.toLowerCase())) return 'มีหน่วยงานชื่อนี้อยู่แล้ว';
  return null;
}

export function UnitsManager({ units, onRename }: {
  units: Unit[];
  onRename: (unitId: string, name: string) => Promise<void> | void;
}) {
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [saved, setSaved] = useState('');
  return (
    <section>
      <h1 style={{ fontSize: 22 }}>จัดการหน่วยงาน</h1>
      <p className="muted">แก้ชื่อที่แสดงได้ งานและสมาชิกที่ผูกกับหน่วยจะไม่หาย</p>
      {saved && <p role="status" className="card">{saved}</p>}
      {units.map((u) => {
        const value = drafts[u.id] ?? u.name;
        const err = value === u.name ? null : unitNameError(value, u.id, units);
        const changed = value.trim() !== u.name;
        return (
          <form key={u.id} className="card" onSubmit={async (e) => {
            e.preventDefault();
            if (err || !changed) return;
            await onRename(u.id, value.trim());
            setDrafts((d) => { const { [u.id]: _, ...rest } = d; return rest; });
            setSaved(`เปลี่ยนชื่อเป็น "${value.trim()}" แล้ว`);
          }}>
            <label className="field">{u.id}
              <input value={value} aria-label={`ชื่อหน่วย ${u.id}`} aria-invalid={!!err}
                onChange={(e) => setDrafts((d) => ({ ...d, [u.id]: e.target.value }))} />
            </label>
            {err && <p className="err" role="alert">{err}</p>}
            <button className="btn primary" type="submit" disabled={!!err || !changed}>บันทึก</button>
          </form>
        );
      })}
    </section>
  );
}
