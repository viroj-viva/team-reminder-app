// The repo is public, so GitHub Actions logs are readable by anyone. The worker therefore never logs
// error messages, stacks, or input values (they can hold emails, chat IDs, task text or pieces of a secret).

export function parseServiceAccount(raw: string): Record<string, unknown> {
  try { return JSON.parse(raw) as Record<string, unknown>; } catch { throw new Error('FIREBASE_SERVICE_ACCOUNT is not valid JSON'); }
}

/** Only the error class name and a numeric/string code, nothing else. */
export function describeError(e: unknown): string {
  if (!(e instanceof Error)) return 'non-Error value';
  const code = (e as { code?: unknown }).code;
  const safeCode = typeof code === 'number' || (typeof code === 'string' && /^[A-Za-z0-9_./-]{1,40}$/.test(code)) ? ` code=${code}` : '';
  return `${e.name}${safeCode}`;
}

/** Firestore free quota: 50,000 reads a day, shared by every run (Mon-Fri 08:00-18:00 Bangkok, every 30 minutes). */
export const RUNS_PER_DAY = 21;
export const READS_BUDGET_PER_RUN = Math.floor(50_000 / RUNS_PER_DAY);
/** A query that returns nothing is still billed as one read. */
export const queryReads = (size: number): number => Math.max(1, size);
