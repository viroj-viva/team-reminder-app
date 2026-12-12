import type { Unit } from './model';

/** The 19 units: sales, registration, and 17 branches (one unit each). */
export function buildUnits(): Unit[] {
  const branches: Unit[] = Array.from({ length: 17 }, (_, i) => {
    const n = String(i + 1).padStart(2, '0');
    return { id: `branch-${n}`, name: `สาขา ${n}`, kind: 'branch' as const };
  });
  return [
    { id: 'sales', name: 'ฝ่ายขาย', kind: 'sales' },
    { id: 'registration', name: 'ฝ่ายขึ้นทะเบียน', kind: 'registration' },
    ...branches,
  ];
}
