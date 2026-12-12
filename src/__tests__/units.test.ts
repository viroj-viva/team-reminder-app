import { describe, expect, it } from 'vitest';
import { buildUnits, sortUnits } from '../units';

describe('buildUnits', () => {
  const units = buildUnits();
  it('has 18 units with unique ids', () => {
    expect(units).toHaveLength(18);
    expect(new Set(units.map((u) => u.id)).size).toBe(18);
  });
  it('has registration and 17 branches, and no sales unit', () => {
    expect(units.filter((u) => u.kind === 'branch')).toHaveLength(17);
    expect(units.map((u) => u.id)).toEqual(expect.arrayContaining(['registration', 'branch-01', 'branch-17']));
    expect(units.map((u) => u.id)).not.toContain('sales');
  });
  it('branch units are named with the 17 real 4-character codes', () => {
    const names = units.filter((u) => u.kind === 'branch').map((u) => u.name);
    expect(names).toHaveLength(17);
    expect(new Set(names).size).toBe(17);
    for (const n of names) expect(n).toMatch(/^[A-Z0-9]{4}$/);
    expect(names).toEqual(expect.arrayContaining(['CTEV', 'THE9', 'SV33', 'VICT']));
  });
  it('lists the 17 branches A–Z and puts the registration team last', () => {
    const names = units.map((u) => u.name);
    expect(names.slice(0, 17)).toEqual([...names.slice(0, 17)].sort());
    expect(names.slice(0, 3)).toEqual(['CCBR', 'CCWT', 'CHAN']);
    expect(names[17]).toBe('Regulatory Affairs Team');
    expect(units[17].kind).toBe('registration');
  });
  it('sortUnits keeps that order even if an Admin renames units', () => {
    const renamed = units.map((u) => (u.id === 'branch-01' ? { ...u, name: 'ZZZZ' } : u));
    const out = sortUnits(renamed).map((u) => u.name);
    expect(out[16]).toBe('ZZZZ');
    expect(out[17]).toBe('Regulatory Affairs Team');
  });
});
