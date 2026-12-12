import type { AppUser, Project, Step } from '../src/model';
import { dueReminders, type Reminder, type SentLog } from '../src/logic/reminders';
import type { SendResult } from './telegram';

export interface Deps {
  loadOpenProjects(): Promise<Project[]>;
  loadSteps(projectId: string): Promise<Step[]>;
  loadSentKeys(): Promise<SentLog>;
  recordSent(key: string, at: Date): Promise<void>;
  loadMembers(unitId: string): Promise<AppUser[]>;
  loadAdmins(): Promise<AppUser[]>;
  sendTelegram(chatId: number, text: string): Promise<SendResult>;
  sendPush(user: AppUser, title: string, body: string): Promise<void>;
}

export function reminderText(r: Reminder, p: Project, step?: Step): string {
  const t = p.title;
  switch (r.kind) {
    case 'assigned': return `มีงานใหม่มอบหมาย: ${t}`;
    case 'day_before': return `พรุ่งนี้ครบกำหนด: ${t}`;
    case 'due_day': return `วันนี้ครบกำหนด: ${t}`;
    case 'overdue_daily': return `เลยกำหนดแล้ว: ${t}`;
    case 'admin_escalation': return `งานเลยกำหนดเกิน 2 วัน (${p.unitId}): ${t}`;
    case 'waiting_followup': return `ติดตามเรื่องที่รอต่างประเทศ: ${step?.title ?? ''} (${t})`;
  }
}

/** Telegram first; if that is missing or not "ok", fall back to Web Push. Returns whether it reached the person. */
async function deliver(deps: Deps, user: AppUser, text: string): Promise<boolean> {
  if (user.telegramChatId !== undefined && (await deps.sendTelegram(user.telegramChatId, text)) === 'ok') return true;
  if (user.fcmTokens && user.fcmTokens.length > 0) {
    try { await deps.sendPush(user, 'เตือนงาน', text); return true; } catch { return false; }
  }
  return false;
}

/**
 * One cycle. A reminder key is recorded only after at least one recipient was reached,
 * so an undelivered reminder is retried next cycle instead of being lost.
 */
export async function runReminderCycle(now: Date, deps: Deps): Promise<{ sent: number; failed: number }> {
  const sent = await deps.loadSentKeys();
  let ok = 0;
  let failed = 0;
  const admins = await deps.loadAdmins();
  for (const project of await deps.loadOpenProjects()) {
    const steps = await deps.loadSteps(project.id);
    const reminders = dueReminders(project, steps, sent, now);
    if (reminders.length === 0) continue;
    const members = await deps.loadMembers(project.unitId);
    for (const r of reminders) {
      const recipients = r.kind === 'admin_escalation' ? admins : members;
      const text = reminderText(r, project, steps.find((s) => s.id === r.stepId));
      let reached = 0;
      for (const u of recipients) if (await deliver(deps, u, text)) reached++;
      if (reached > 0) { await deps.recordSent(r.key, now); sent.add(r.key); ok++; } else failed++;
    }
  }
  return { sent: ok, failed };
}
