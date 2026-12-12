import type { Unit } from './model';

/** Real 4-character branch codes, in A–Z order. The unit id stays `branch-NN` so it never changes if an Admin renames a unit. */
export const BRANCH_CODES = [
  'CTEV', 'ICSM', 'CRDC', 'CHAN', 'CCWT', 'CMHC', 'THE9', 'RPTN',
  'PDPK', 'CTR3', 'RLKB', 'TMBK', 'CCBR', 'CSRC', 'SV33', 'ONUT', 'VICT',
].sort();

/** Branches A–Z by name first, then every other unit (e.g. registration) after them. */
export function sortUnits(units: Unit[]): Unit[] {
  const rank = (u: Unit) => (u.kind === 'branch' ? 0 : 1);
  return [...units].sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name, 'en'));
}

/** The 18 units: 17 branches (one unit each) and the registration team. Sales is left out for now. */
export function buildUnits(): Unit[] {
  const branches: Unit[] = BRANCH_CODES.map((code, i) => ({
    id: `branch-${String(i + 1).padStart(2, '0')}`, name: code, kind: 'branch' as const,
  }));
  return sortUnits([...branches, { id: 'registration', name: 'Regulatory Affairs Team', kind: 'registration' }]);
}
