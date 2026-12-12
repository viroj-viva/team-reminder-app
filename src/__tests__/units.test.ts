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
});
