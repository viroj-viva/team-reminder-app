import { describe, expect, it } from 'vitest';
import { describeError, parseServiceAccount } from '../safe';

describe('parseServiceAccount', () => {
  it('parses valid JSON', () => {
    expect(parseServiceAccount('{"project_id":"p"}')).toEqual({ project_id: 'p' });
  });
  it('on bad JSON throws a generic message that contains none of the input', () => {
    const raw = '{"private_key":"SECRETXYZ-user@example.com';
    let msg = '';
    try { parseServiceAccount(raw); } catch (e) { msg = String((e as Error).message); }
    expect(msg).toContain('FIREBASE_SERVICE_ACCOUNT');
    expect(msg).not.toContain('SECRETXYZ');
    expect(msg).not.toContain('example.com');
  });
});

describe('describeError', () => {
  it('keeps only the error name and code, never the message, stack or cause', () => {
    const e = Object.assign(new Error('NOT_FOUND users/abc ricky@petloverscentre.com chat 123456 งานลับ'), { code: 5, cause: 'x' });
    const out = describeError(e);
    expect(out).toBe('Error code=5');
    expect(out).not.toMatch(/ricky|123456|งานลับ|abc/);
  });
  it('handles non-Error values without echoing them', () => {
    expect(describeError('token 123:SECRET')).toBe('non-Error value');
    expect(describeError(undefined)).toBe('non-Error value');
  });
});
