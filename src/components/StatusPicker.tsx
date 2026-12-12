import { useState } from 'react';
import type { StepStatus } from '../model';
import { DEFAULT_FOLLOWUP_DAYS } from '../logic/reminders';
import { isValidFollowupDays, STATUS_GLYPH, STATUS_LABEL } from '../format';

const ORDER: StepStatus[] = ['not_started', 'in_progress', 'waiting_abroad', 'done'];

export function StatusPicker({ value, followupDays, onChange }: {
  value: StepStatus;
  followupDays: number | null;
  onChange: (to: StepStatus, followupDays?: number) => void;
}) {
  const [picking, setPicking] = useState<StepStatus | null>(value === 'waiting_abroad' ? 'waiting_abroad' : null);
  const [days, setDays] = useState(String(followupDays ?? DEFAULT_FOLLOWUP_DAYS));
  const n = Number(days);
  const valid = days.trim() !== '' && isValidFollowupDays(n);

  return (
    <div>
      <div className="pick" role="group" aria-label="สถานะขั้นตอน">
        {ORDER.map((s) => (
          <button key={s} type="button" aria-pressed={value === s}
            onClick={() => (s === 'waiting_abroad' ? setPicking(s) : (setPicking(null), onChange(s)))}>
            <span aria-hidden>{STATUS_GLYPH[s]}</span> {STATUS_LABEL[s]}
          </button>
        ))}
      </div>
      {picking === 'waiting_abroad' && (
        <div className="card">
          <label className="field">
            เตือนทุกกี่วัน
            <input type="number" inputMode="numeric" min={1} max={30} value={days}
              onChange={(e) => setDays(e.target.value)} aria-invalid={!valid} />
          </label>
          {!valid && <p className="err" role="alert">ใส่จำนวนวัน 1–30</p>}
          <button type="button" className="btn primary" disabled={!valid}
            onClick={() => { onChange('waiting_abroad', n); }}>บันทึก</button>
        </div>
      )}
    </div>
  );
}
