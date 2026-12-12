const HOUR = 3_600_000;
const DAY = 24 * HOUR;

/** Thai duration, e.g. "1 วัน 2 ชม." Rounds down to whole hours. */
export function formatDuration(ms: number): string {
  const days = Math.floor(ms / DAY);
  const hours = Math.floor((ms % DAY) / HOUR);
  if (days === 0 && hours === 0) return 'น้อยกว่า 1 ชม.';
  const parts: string[] = [];
  if (days > 0) parts.push(`${days} วัน`);
  if (hours > 0) parts.push(`${hours} ชม.`);
  return parts.join(' ');
}

export function isValidFollowupDays(n: number): boolean {
  return Number.isInteger(n) && n >= 1 && n <= 30;
}

/** Due date as end of that day in Bangkok (UTC+7). Input "YYYY-MM-DD". */
export function endOfBangkokDay(date: string): Date {
  return new Date(`${date}T23:59:59+07:00`);
}

export const STATUS_LABEL = {
  not_started: 'ยังไม่เริ่ม',
  in_progress: 'กำลังทำ',
  waiting_abroad: 'รอต่างประเทศ',
  done: 'เสร็จแล้ว',
} as const;

/** Glyph so status never relies on colour alone. */
export const STATUS_GLYPH = { not_started: '○', in_progress: '▶', waiting_abroad: '⏳', done: '✓' } as const;

export const PROJECT_STATUS_LABEL = { done: 'เสร็จแล้ว', late: 'ล่าช้า', on_track: 'ตามแผน' } as const;
