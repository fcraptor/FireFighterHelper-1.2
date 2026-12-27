import AsyncStorage from '@react-native-async-storage/async-storage';
import { devError } from '../utils/devLog';

export const KDR_TEMPLATES_STORAGE_KEY = '@kdr/opis-templates';

export interface KdrDescriptionTemplate {
  id: string;
  name: string;
  content: string;
  updatedAt?: number;
}

export const INITIAL_GENERAL_TEMPLATE: KdrDescriptionTemplate = {
  id: 'default-ogolny',
  name: 'Ogólny',
  content:
    'Sytuacja zastana:\n' +
    '-\n' +
    'Podjęte działania:\n' +
    '- zabezpieczenie miejsca zdarzenia\n' +
    '-\n\n' +
    'Kierowanie działaniami ratowniczymi realizowane było na poziomie interwencyjnym przez X od godz.\n\n' +
    'Kierujący działaniem ratowniczym nie skorzystał z żadnych uprawnień określonych w Rozporządzeniu Rady Ministrów z dnia 4 lipca 1992 r w sprawie zakresu i trybu korzystania z praw przez kierującego działaniem ratowniczym.',
};

async function readTemplates(): Promise<KdrDescriptionTemplate[]> {
  try {
    const raw = await AsyncStorage.getItem(KDR_TEMPLATES_STORAGE_KEY);
    if (raw === null) {
      // Pierwsze uruchomienie — zapisujemy początkowy szablon "Ogólny" jako zwykły, edytowalny i usuwalny szablon
      const initial = [INITIAL_GENERAL_TEMPLATE];
      await AsyncStorage.setItem(KDR_TEMPLATES_STORAGE_KEY, JSON.stringify(initial));
      return initial;
    }

    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const list = parsed
      .filter(
        (item): item is KdrDescriptionTemplate =>
          Boolean(
            item &&
              typeof item === 'object' &&
              typeof item.id === 'string' &&
              typeof item.name === 'string' &&
              typeof item.content === 'string',
          ),
      )
      .map((item) => ({
        id: item.id,
        name: item.name,
        content: item.content,
        updatedAt: typeof item.updatedAt === 'number' ? item.updatedAt : undefined,
      }));

    return list;
  } catch (err) {
    devError('[KDR Templates] Failed to read templates:', err);
    return [INITIAL_GENERAL_TEMPLATE];
  }
}

async function writeTemplates(templates: KdrDescriptionTemplate[]): Promise<void> {
  await AsyncStorage.setItem(KDR_TEMPLATES_STORAGE_KEY, JSON.stringify(templates));
}

export async function loadKdrTemplates(): Promise<KdrDescriptionTemplate[]> {
  return readTemplates();
}

export async function createKdrTemplate(
  name: string,
  content: string,
): Promise<KdrDescriptionTemplate[]> {
  const current = await readTemplates();
  const nextItem: KdrDescriptionTemplate = {
    id: `tpl-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: name.trim(),
    content,
    updatedAt: Date.now(),
  };
  const updated = [...current, nextItem];
  await writeTemplates(updated);
  return updated;
}

export async function updateKdrTemplate(
  id: string,
  name: string,
  content: string,
): Promise<KdrDescriptionTemplate[]> {
  const current = await readTemplates();
  const updated = current.map((item) =>
    item.id === id
      ? { ...item, name: name.trim(), content, updatedAt: Date.now() }
      : item,
  );
  await writeTemplates(updated);
  return updated;
}

export async function deleteKdrTemplate(id: string): Promise<KdrDescriptionTemplate[]> {
  const current = await readTemplates();
  const updated = current.filter((item) => item.id !== id);
  await writeTemplates(updated);
  return updated;
}
