import { describe, expect, it, vi } from 'vitest';
import { sendPush, withoutTokens } from '../push';

describe('push', () => {
  it('sends nothing for an empty token list', async () => {
    const m = { sendEachForMulticast: vi.fn() };
    expect(await sendPush(m, [], 't', 'b')).toEqual({ invalidTokens: [] });
    expect(m.sendEachForMulticast).not.toHaveBeenCalled();
  });
  it('reports only dead tokens, and they can be removed from the user doc', async () => {
    const m = { sendEachForMulticast: async () => ({ responses: [
      {}, { error: { code: 'messaging/registration-token-not-registered' } }, { error: { code: 'messaging/internal-error' } },
    ] }) };
    const r = await sendPush(m, ['a', 'b', 'c'], 't', 'b');
    expect(r.invalidTokens).toEqual(['b']);
    expect(withoutTokens(['a', 'b', 'c'], r.invalidTokens)).toEqual(['a', 'c']);
    expect(withoutTokens(undefined, ['x'])).toEqual([]);
  });
});
