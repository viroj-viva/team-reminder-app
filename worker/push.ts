export interface PushResult { error?: { code: string } }
export interface Messaging {
  sendEachForMulticast(m: { tokens: string[]; notification: { title: string; body: string } }): Promise<{ responses: PushResult[] }>;
}
const DEAD = new Set(['messaging/registration-token-not-registered', 'messaging/invalid-registration-token']);

export async function sendPush(
  messaging: Messaging, tokens: string[], title: string, body: string,
): Promise<{ invalidTokens: string[] }> {
  if (tokens.length === 0) return { invalidTokens: [] };
  const res = await messaging.sendEachForMulticast({ tokens, notification: { title, body } });
  return { invalidTokens: tokens.filter((_, i) => DEAD.has(res.responses[i]?.error?.code ?? '')) };
}

export const withoutTokens = (tokens: string[] | undefined, invalid: string[]): string[] =>
  (tokens ?? []).filter((t) => !invalid.includes(t));
