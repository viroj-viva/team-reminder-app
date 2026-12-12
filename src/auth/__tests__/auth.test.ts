import { describe, expect, it, vi } from 'vitest';
import { acceptInvite, buildInvite, normalizeEmail, sendReset, type AuthDeps } from '../auth';
import type { Invite } from '../../model';

const deps = (invite: Invite | null): AuthDeps & Record<string, ReturnType<typeof vi.fn>> => ({
  getInvite: vi.fn(async () => invite), createAuthUser: vi.fn(async () => 'uid1'), deleteAuthUser: vi.fn(async () => {}),
  saveUser: vi.fn(async () => {}), deleteInvite: vi.fn(async () => {}), sendPasswordReset: vi.fn(async () => {}),
}) as never;

describe('auth', () => {
  it('normalizeEmail trims and lowercases', () => expect(normalizeEmail(' Viroj@Example.COM ')).toBe('viroj@example.com'));

  it('accept finds the invite regardless of case, creates user from it, deletes the invite', async () => {
    const d = deps({ emailLower: 'somchai@petloverscentre.com', unitId: 'branch-05', role: 'member' });
    const u = await acceptInvite(d, 'Somchai@PetLoversCentre.com', 'password123');
    expect(d.getInvite).toHaveBeenCalledWith('somchai@petloverscentre.com');
    expect(u).toEqual({ uid: 'uid1', email: 'somchai@petloverscentre.com', role: 'member', unitId: 'branch-05' });
    expect(d.saveUser).toHaveBeenCalledWith(u);
    expect(d.deleteInvite).toHaveBeenCalledWith('somchai@petloverscentre.com');
  });

  it('no invite → rejected, the new account is removed and no profile is saved', async () => {
    const d = deps(null);
    await expect(acceptInvite(d, 'x@y.com', 'password123')).rejects.toThrow('ไม่พบคำเชิญ');
    expect(d.deleteAuthUser).toHaveBeenCalledTimes(1);
    expect(d.saveUser).not.toHaveBeenCalled();
  });

  it('if saving the profile fails the account is removed and the invite is kept', async () => {
    const d = deps({ emailLower: 'a@b.com', unitId: 'sales', role: 'member' });
    (d.saveUser as unknown as ReturnType<typeof vi.fn>).mockRejectedValueOnce(new Error('denied'));
    await expect(acceptInvite(d, 'a@b.com', 'password123')).rejects.toThrow('denied');
    expect(d.deleteAuthUser).toHaveBeenCalledTimes(1);
    expect(d.deleteInvite).not.toHaveBeenCalled();
  });

  it('short password is rejected before any account is created', async () => {
    const d = deps({ emailLower: 'a@b.com', unitId: 'sales', role: 'member' });
    await expect(acceptInvite(d, 'a@b.com', 'short')).rejects.toThrow('8');
    expect(d.createAuthUser).not.toHaveBeenCalled();
  });

  it('member invite without a unit is rejected; admin invite has no unit', () => {
    expect(() => buildInvite({ email: 'a@b.com', unitId: null, role: 'member' })).toThrow('หน่วย');
    expect(buildInvite({ email: 'Viroj@PetLoversCentre.com', unitId: 'sales', role: 'admin' }))
      .toEqual({ emailLower: 'viroj@petloverscentre.com', unitId: null, role: 'admin' });
  });

  it('rejects a malformed email', () => expect(() => buildInvite({ email: 'nope', unitId: 'sales', role: 'member' })).toThrow('อีเมล'));

  it('sendReset normalizes the email', async () => {
    const d = deps(null);
    await sendReset(d, ' A@B.com ');
    expect(d.sendPasswordReset).toHaveBeenCalledWith('a@b.com');
  });
});
