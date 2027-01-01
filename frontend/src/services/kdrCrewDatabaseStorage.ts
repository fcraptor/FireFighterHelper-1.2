import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  KdrCrewMember,
  KdrCrewRole,
  normalizeCrewRoles,
  sortCrewMembers,
} from '../utils/kdrCrewHelpers';

const CREW_DB_STORAGE_KEY = '@ffh_kdr_crew_database_v1';

export interface KdrCrewMemberDraft {
  id?: string;
  rank: string;
  fullName: string;
  roles: KdrCrewRole[];
}

function sanitizeMember(raw: unknown): KdrCrewMember | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const id = typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim() : '';
  const fullName = typeof obj.fullName === 'string' ? obj.fullName.trim().replace(/\s+/g, ' ') : '';
  const rank = typeof obj.rank === 'string' ? obj.rank.trim().replace(/\s+/g, ' ') : '';
  const roles = normalizeCrewRoles(obj.roles);
  if (!id || !fullName || roles.length === 0) return null;

  const createdAt = typeof obj.createdAt === 'number' && Number.isFinite(obj.createdAt)
    ? obj.createdAt
    : Date.now();
  const updatedAt = typeof obj.updatedAt === 'number' && Number.isFinite(obj.updatedAt)
    ? obj.updatedAt
    : createdAt;

  return {
    id,
    rank,
    fullName,
    roles,
    createdAt,
    updatedAt,
  };
}

export async function loadCrewDatabase(): Promise<KdrCrewMember[]> {
  try {
    const raw = await AsyncStorage.getItem(CREW_DB_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const valid = parsed
      .map(sanitizeMember)
      .filter((item): item is KdrCrewMember => item !== null);
    return sortCrewMembers(valid);
  } catch {
    return [];
  }
}

export async function saveCrewDatabase(members: KdrCrewMember[]): Promise<void> {
  const sorted = sortCrewMembers(members);
  await AsyncStorage.setItem(CREW_DB_STORAGE_KEY, JSON.stringify(sorted));
}

export async function upsertCrewMember(draft: KdrCrewMemberDraft): Promise<KdrCrewMember[]> {
  const fullName = draft.fullName.trim().replace(/\s+/g, ' ');
  const rank = draft.rank.trim().replace(/\s+/g, ' ');
  const roles = normalizeCrewRoles(draft.roles);

  if (!fullName) {
    throw new Error('Wpisz imię i nazwisko osoby.');
  }
  if (roles.length === 0) {
    throw new Error('Zaznacz przynajmniej jedną rolę (Dowódca, Kierowca lub Ratownik).');
  }

  const current = await loadCrewDatabase();
  const now = Date.now();

  let updated: KdrCrewMember[];
  if (draft.id) {
    const exists = current.some((m) => m.id === draft.id);
    if (exists) {
      updated = current.map((m) =>
        m.id === draft.id
          ? {
              ...m,
              rank,
              fullName,
              roles,
              updatedAt: now,
            }
          : m,
      );
    } else {
      updated = [
        ...current,
        {
          id: draft.id,
          rank,
          fullName,
          roles,
          createdAt: now,
          updatedAt: now,
        },
      ];
    }
  } else {
    const newId = `crew_${now}_${Math.random().toString(36).slice(2, 8)}`;
    updated = [
      ...current,
      {
        id: newId,
        rank,
        fullName,
        roles,
        createdAt: now,
        updatedAt: now,
      },
    ];
  }

  const sorted = sortCrewMembers(updated);
  await saveCrewDatabase(sorted);
  return sorted;
}

export async function deleteCrewMember(id: string): Promise<KdrCrewMember[]> {
  const current = await loadCrewDatabase();
  const filtered = current.filter((m) => m.id !== id);
  await saveCrewDatabase(filtered);
  return filtered;
}
