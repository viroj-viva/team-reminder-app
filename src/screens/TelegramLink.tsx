import { useState } from 'react';
import { LINK_TTL_MS } from '../logic/linkCode';

const TTL_MIN = LINK_TTL_MS / 60_000;

/** Link the member's Telegram chat. The bot answers on the worker's next run (every 30 minutes, Mon–Fri 08:00–18:00 Bangkok). */
export function TelegramLink({ linked, botUsername, onCreateCode }: {
  linked: boolean;
  botUsername?: string;
  onCreateCode: () => Promise<string>;
}) {
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (linked) {
    return <section className="card"><p>เชื่อม Telegram แล้ว จะได้รับการเตือนงานทางนั้น</p></section>;
  }

  async function ask() {
    setBusy(true); setError('');
    try { setCode(await onCreateCode()); } catch { setError('ขอรหัสไม่สำเร็จ ลองใหม่อีกครั้ง'); } finally { setBusy(false); }
  }

  return (
    <section className="card">
      <h1 style={{ fontSize: 20 }}>เชื่อม Telegram</h1>
      <button className="btn primary" type="button" disabled={busy} onClick={() => void ask()}>
        {code ? 'ขอรหัสใหม่' : 'ขอรหัสเชื่อมต่อ'}
      </button>
      {error && <p className="err" role="alert">{error}</p>}
      {code && (
        <>
          <p>รหัสของคุณ</p>
          <p style={{ fontSize: 28, letterSpacing: 4, fontWeight: 700 }}>{code}</p>
          <p>
            ส่งรหัสนี้ให้บอท{' '}
            {botUsername ? <a href={`https://t.me/${botUsername}`} target="_blank" rel="noreferrer">@{botUsername}</a> : 'ของบริษัท'}{' '}
            ใน Telegram (รหัสใช้ได้ {TTL_MIN} นาที ใช้ได้ครั้งเดียว)
          </p>
          <p className="muted">บอทจะยืนยันกลับไม่เกิน 30 นาที ในเวลาทำการ (จันทร์–ศุกร์ 08:00–18:00) ไม่ใช่ทันที</p>
        </>
      )}
    </section>
  );
}
