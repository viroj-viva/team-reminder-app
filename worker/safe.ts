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
