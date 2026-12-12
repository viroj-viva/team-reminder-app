import { describe, expect, it } from 'vitest';
import { buildUnits } from '../units';

describe('buildUnits', () => {
  const units = buildUnits();
  it('has 19 units with unique ids', () => {
    expect(units).toHaveLength(19);
    expect(new Set(units.map((u) => u.id)).size).toBe(19);
  });
  it('has sales, registration and 17 branches', () => {
    expect(units.filter((u) => u.kind === 'branch')).toHaveLength(17);
    expect(units.map((u) => u.id)).toEqual(expect.arrayContaining(['sales', 'registration', 'branch-01', 'branch-17']));
  });
  it('branch units are named with the 17 real 4-character codes', () => {
    const names = units.filter((u) => u.kind === 'branch').map((u) => u.name);
    expect(names).toHaveLength(17);
    expect(new Set(names).size).toBe(17);
    for (const n of names) expect(n).toMatch(/^[A-Z0-9]{4}$/);
    expect(names).toEqual(expect.arrayContaining(['CTEV', 'THE9', 'SV33', 'VICT']));
  });
});
