import type { Unit } from './model';

/** Real 4-character branch codes. The unit id stays `branch-NN` so it never changes if an Admin renames a unit. */
export const BRANCH_CODES = [
  'CTEV', 'ICSM', 'CRDC', 'CHAN', 'CCWT', 'CMHC', 'THE9', 'RPTN',
  'PDPK', 'CTR3', 'RLKB', 'TMBK', 'CCBR', 'CSRC', 'SV33', 'ONUT', 'VICT',
] as const;

/** The 19 units: sales, registration, and 17 branches (one unit each). */
export function buildUnits(): Unit[] {
  const branches: Unit[] = BRANCH_CODES.map((code, i) => ({
    id: `branch-${String(i + 1).padStart(2, '0')}`, name: code, kind: 'branch' as const,
  }));
  return [
    { id: 'sales', name: 'ฝ่ายขาย', kind: 'sales' },
    { id: 'registration', name: 'ฝ่ายขึ้นทะเบียน', kind: 'registration' },
    ...branches,
  ];
}
