// Pure-logic data types. Timestamps are JS Dates here; the Firestore layer converts at the edge.
export type StepStatus = 'not_started' | 'in_progress' | 'waiting_abroad' | 'done';

export interface Project {
  id: string;
  title: string;
  kind: 'assigned' | 'micro';
  unitId: string;
  createdBy: string;
  dueAt: Date;
  details: string;
  createdAt: Date;
}

export interface Step {
  id: string;
  projectId: string;
  unitId: string;
  title: string;
  order: number;
  status: StepStatus;
  /** Days between follow-up reminders while waiting_abroad; null = default (3). */
  followupDays: number | null;
  /** When the step entered its current status. */
  statusSince: Date;
  createdAt: Date;
}

export interface StepLog {
  id: string;
  stepId: string;
  projectId: string;
  unitId: string;
  from: StepStatus | null;
  to: StepStatus;
  at: Date;
  by: string;
}

export interface Unit {
  id: string;
  name: string;
  kind: 'sales' | 'registration' | 'branch';
}

export interface AppUser {
  uid: string;
  email: string;
  role: 'admin' | 'member';
  /** Exactly one unit for a member; null for an Admin. */
  unitId: string | null;
  telegramChatId?: number;
  fcmTokens?: string[];
}

/** Stored at invites/{emailLower}. */
export interface Invite {
  emailLower: string;
  unitId: string | null;
  role: 'admin' | 'member';
}
