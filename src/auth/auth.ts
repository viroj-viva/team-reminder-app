import type { AppUser, Invite } from '../model';

export const normalizeEmail = (email: string): string => email.trim().toLowerCase();

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type InviteInput = { email: string; unitId: string | null; role: 'admin' | 'member' };

/** Returns an Invite, or throws. A member must have exactly one unit; an Admin has none. */
export function buildInvite(i: InviteInput): Invite {
  const emailLower = normalizeEmail(i.email);
  if (!EMAIL.test(emailLower)) throw new Error('อีเมลไม่ถูกต้อง');
  if (i.role === 'member' && !i.unitId) throw new Error('สมาชิกต้องมีหน่วยงาน 1 หน่วย');
  return { emailLower, unitId: i.role === 'admin' ? null : i.unitId, role: i.role };
}

/** The users/{uid} document an accepted invite produces (must match the Firestore rules exactly). */
export function userFromInvite(invite: Invite, uid: string): AppUser {
  return { uid, email: invite.emailLower, role: invite.role, unitId: invite.unitId };
}

export interface AuthDeps {
  getInvite(emailLower: string): Promise<Invite | null>;
  createAuthUser(email: string, password: string): Promise<string>; // returns uid
  saveUser(user: AppUser): Promise<void>;
  deleteInvite(emailLower: string): Promise<void>;
  sendPasswordReset(email: string): Promise<void>;
}

/** Email is matched case-insensitively. No invite → rejected before any account is created. */
export async function acceptInvite(deps: AuthDeps, email: string, password: string): Promise<AppUser> {
  const emailLower = normalizeEmail(email);
  const invite = await deps.getInvite(emailLower);
  if (!invite) throw new Error('ไม่พบคำเชิญสำหรับอีเมลนี้');
  if (password.length < 8) throw new Error('รหัสผ่านต้องมีอย่างน้อย 8 ตัวอักษร');
  const uid = await deps.createAuthUser(emailLower, password);
  const user = userFromInvite(invite, uid);
  await deps.saveUser(user);
  await deps.deleteInvite(emailLower);
  return user;
}

export const sendReset = (deps: AuthDeps, email: string): Promise<void> => deps.sendPasswordReset(normalizeEmail(email));
