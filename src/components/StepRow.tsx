import { useState } from 'react';
import type { Step, StepStatus } from '../model';
import { STATUS_GLYPH, STATUS_LABEL } from '../format';
import { StatusPicker } from './StatusPicker';

export function StepRow({ step, justDone, onSetStatus }: {
  step: Step;
  justDone: boolean;
  onSetStatus: (id: string, to: StepStatus, followupDays?: number) => void;
}) {
  const [open, setOpen] = useState(false);
  const done = step.status === 'done';
  return (
    <li className={`step${done ? ' is-done' : ''}${justDone ? ' pop' : ''}`} style={{ listStyle: 'none', flexWrap: 'wrap' }}>
      <button type="button" className="tick" aria-label={done ? `ยกเลิกเสร็จ ${step.title}` : `ติ๊กเสร็จ ${step.title}`}
        onClick={() => onSetStatus(step.id, done ? 'in_progress' : 'done')}>{done ? '✓' : ''}</button>
      <button type="button" className="btn" style={{ flex: 1, textAlign: 'left', border: 'none' }}
        aria-expanded={open} onClick={() => setOpen(!open)}>
        <div>{step.title}</div>
        <div className="muted" style={{ fontSize: 13 }}>
          <span aria-hidden>{STATUS_GLYPH[step.status]}</span> {STATUS_LABEL[step.status]}
          {step.status === 'waiting_abroad' && ` · เตือนทุก ${step.followupDays ?? 3} วัน`}
        </div>
      </button>
      {open && (
        <div style={{ flexBasis: '100%' }}>
          <StatusPicker value={step.status} followupDays={step.followupDays}
            onChange={(to, d) => onSetStatus(step.id, to, d)} />
        </div>
      )}
    </li>
  );
}
