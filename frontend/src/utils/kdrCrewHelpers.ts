export type KdrCrewRole = 'dowodca' | 'kierowca' | 'ratownik';

export interface KdrCrewMember {
  id: string;
  rank: string;
  fullName: string;
  roles: KdrCrewRole[];
  createdAt: number;
  updatedAt: number;
}

export const KDR_CREW_ROLES: { key: KdrCrewRole; label: string; pluralLabel: string }[] = [
  { key: 'dowodca', label: 'Dowódca', pluralLabel: 'Dowódcy' },
  { key: 'kierowca', label: 'Kierowca', pluralLabel: 'Kierowcy' },
  { key: 'ratownik', label: 'Ratownik', pluralLabel: 'Ratownicy' },
];

const VALID_ROLES = new Set<KdrCrewRole>(['dowodca', 'kierowca', 'ratownik']);

/**
 * Zwraca sformatowaną nazwę osoby do wstawienia w notatce KDR (np. "mł. asp. Jan Kowalski" lub "Jan Kowalski").
 */
export function formatCrewMemberDisplay(
  member: Pick<KdrCrewMember, 'rank' | 'fullName'>,
): string {
  const rank = String(member.rank ?? '').trim().replace(/\s+/g, ' ');
  const fullName = String(member.fullName ?? '').trim().replace(/\s+/g, ' ');
  if (rank && fullName) {
    return `${rank} ${fullName}`;
  }
  return fullName || rank;
}

/**
 * Czyści i dedupuje listę ról w ustalonej kolejności: dowodca, kierowca, ratownik.
 */
export function normalizeCrewRoles(roles: unknown): KdrCrewRole[] {
  if (!Array.isArray(roles)) return [];
  const present = new Set<KdrCrewRole>();
  for (const item of roles) {
    if (typeof item === 'string' && VALID_ROLES.has(item as KdrCrewRole)) {
      present.add(item as KdrCrewRole);
    }
  }
  return KDR_CREW_ROLES.map((r) => r.key).filter((k) => present.has(k));
}

/**
 * Sortuje osoby alfabetycznie (po imieniu i nazwisku, z polskimi znakami).
 */
export function sortCrewMembers(members: KdrCrewMember[]): KdrCrewMember[] {
  return [...members].sort((a, b) => {
    const byName = a.fullName.localeCompare(b.fullName, 'pl', { sensitivity: 'base' });
    if (byName !== 0) return byName;
    return a.rank.localeCompare(b.rank, 'pl', { sensitivity: 'base' });
  });
}

/**
 * Filtruje osoby z bazy po wybranej roli (dowodca / kierowca / ratownik) i sortuje alfabetycznie.
 */
export function filterCrewMembersByRole(
  members: KdrCrewMember[],
  role: KdrCrewRole,
): KdrCrewMember[] {
  return sortCrewMembers(members.filter((m) => Array.isArray(m.roles) && m.roles.includes(role)));
}

/**
 * Zwraca zbiór znormalizowanych wpisów już obecnych w polu tekstowym (rozdzielonych przecinkiem lub nową linią).
 */
export function parseExistingCrewEntriesSet(existingValue: string): Set<string> {
  const result = new Set<string>();
  const parts = String(existingValue ?? '')
    .split(/[,\n]+/)
    .map((part) => part.trim().replace(/\s+/g, ' '))
    .filter(Boolean);

  for (const part of parts) {
    result.add(part.toLocaleLowerCase('pl'));
  }
  return result;
}

export interface CrewFieldValues {
  dowodca: string;
  kierowca: string;
  ratownicy: string;
}

/**
 * Przełącza zaznaczenie roli przy dodawaniu/edycji osoby w Bazie ratowników.
 * Zaznaczenie „Dowódca” lub „Kierowca” automatycznie zaznacza również „Ratownik”.
 */
export function toggleCrewRoleSelection(
  currentRoles: KdrCrewRole[],
  toggledRole: KdrCrewRole,
): KdrCrewRole[] {
  if (currentRoles.includes(toggledRole)) {
    return normalizeCrewRoles(currentRoles.filter((r) => r !== toggledRole));
  }
  const next: KdrCrewRole[] = [...currentRoles, toggledRole];
  if ((toggledRole === 'dowodca' || toggledRole === 'kierowca') && !next.includes('ratownik')) {
    next.push('ratownik');
  }
  return normalizeCrewRoles(next);
}

/**
 * Zwraca początkowe role formularza Bazy ratowników dla wskazanej roli startowej.
 */
export function getInitialCrewRoles(initialRole: KdrCrewRole | null): KdrCrewRole[] {
  if (!initialRole || initialRole === 'ratownik') {
    return ['ratownik'];
  }
  return normalizeCrewRoles([initialRole, 'ratownik']);
}

/**
 * Sprawdza, czy dana osoba z bazy jest już przypisana w INNYM polu sekcji 33.6
 * niż aktualnie wybierane (`targetRole`). Jeśli tak, zwraca rolę zajmowanego pola.
 */
export function getMemberConflictRoleInCrew(
  member: Pick<KdrCrewMember, 'rank' | 'fullName'>,
  targetRole: KdrCrewRole,
  crew: CrewFieldValues,
): KdrCrewRole | null {
  const displayKey = formatCrewMemberDisplay(member).toLocaleLowerCase('pl');
  if (!displayKey) return null;

  if (targetRole !== 'dowodca' && parseExistingCrewEntriesSet(crew.dowodca).has(displayKey)) {
    return 'dowodca';
  }
  if (targetRole !== 'kierowca' && parseExistingCrewEntriesSet(crew.kierowca).has(displayKey)) {
    return 'kierowca';
  }
  if (targetRole !== 'ratownik' && parseExistingCrewEntriesSet(crew.ratownicy).has(displayKey)) {
    return 'ratownik';
  }
  return null;
}

/**
 * Dopisuje wybranych ratowników po przecinku do istniejącej zawartości pola,
 * pomijając duplikaty (bez rozróżniania wielkości liter).
 */
export function appendRescuersCommaSeparated(
  existingValue: string,
  selectedLabels: string[],
): string {
  const trimmedExisting = String(existingValue ?? '').trim().replace(/[,\s]+$/, '');
  const existingSet = parseExistingCrewEntriesSet(trimmedExisting);
  const toAdd: string[] = [];

  for (const raw of selectedLabels) {
    const clean = String(raw ?? '').trim().replace(/\s+/g, ' ');
    if (!clean) continue;
    const key = clean.toLocaleLowerCase('pl');
    if (existingSet.has(key)) continue;
    existingSet.add(key);
    toAdd.push(clean);
  }

  if (toAdd.length === 0) {
    return trimmedExisting;
  }
  if (!trimmedExisting) {
    return toAdd.join(', ');
  }
  return `${trimmedExisting}, ${toAdd.join(', ')}`;
}
