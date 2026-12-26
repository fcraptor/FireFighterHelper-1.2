import { Ionicons } from '@expo/vector-icons';
import type { CategoryMeta } from './dataService';
import type { SzybkiPomocnikData } from '../types';

export interface CategoryConfig {
  key: string;
  title: string;
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  tabs: { key: string; title: string }[];
}

export interface BuiltInCategoryDef {
  key: string;
  title: string;
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  /**
   * true = kategoria ma wbudowane treści offline i musi być zawsze widoczna,
   * nawet jeśli w arkuszu Google usunięto wszystkie jej wiersze lub brak internetu.
   */
  alwaysVisible: boolean;
}

/**
 * Stała kolejność, nazwy, ikony i kolory kategorii Szybkiego Pomocnika.
 * Kategorie z alwaysVisible=true działają w 100% niezależnie od arkusza Google.
 */
export const BUILT_IN_CATEGORIES: readonly BuiltInCategoryDef[] = [
  { key: 'woda', title: 'Woda', icon: 'water', color: '#2196F3', alwaysVisible: true },
  { key: 'piana', title: 'Piana', icon: 'cloud', color: '#9C27B0', alwaysVisible: true },
  { key: 'chemia', title: 'Chemia', icon: 'flask', color: '#FF9800', alwaysVisible: true },
  { key: 'adr', title: 'ADR', icon: 'warning', color: '#F44336', alwaysVisible: true },
  { key: 'lpr', title: 'LPR', icon: 'airplane', color: '#00BCD4', alwaysVisible: true },
  { key: 'kpp', title: 'KPP', icon: 'medkit', color: '#E91E63', alwaysVisible: true },
  { key: 'lacznosc', title: 'Łączność', icon: 'radio', color: '#607D8B', alwaysVisible: false },
  { key: 'promieniowanie', title: 'Promieniowanie', icon: 'nuclear', color: '#FFEB3B', alwaysVisible: false },
  { key: 'kdr', title: 'KDR', icon: 'people', color: '#795548', alwaysVisible: true },
];

// Stałe mapowanie ikon i kolorów wbudowane w aplikację (niezależne od arkusza Google)
const iconMapping: Record<string, keyof typeof Ionicons.glyphMap> = Object.fromEntries(
  BUILT_IN_CATEGORIES.map((c) => [c.key, c.icon]),
);

const colorMapping: Record<string, string> = Object.fromEntries(
  BUILT_IN_CATEGORIES.map((c) => [c.key, c.color]),
);

// Default fallback icon and color for unknown categories
const DEFAULT_ICON: keyof typeof Ionicons.glyphMap = 'folder-outline';
const DEFAULT_COLOR = '#4CAF50';

// Generate color based on category name for new categories
const generateColor = (name: string): string => {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  const hue = Math.abs(hash % 360);
  return `hsl(${hue}, 65%, 45%)`;
};

export const getBuiltInCategoryDef = (key: string): BuiltInCategoryDef | undefined => {
  const norm = (key || '').trim().toLowerCase();
  return BUILT_IN_CATEGORIES.find((c) => c.key === norm);
};

/**
 * Scala dane z arkusza Google (obrazy/PDF-y) ze stałą bazą kategorii offline.
 * Dzięki temu kategorie z treściami offline (Woda, Piana, Chemia, ADR, LPR, KPP, KDR)
 * zawsze istnieją w aplikacji, nawet po usunięciu ich wierszy z Google Sheets lub bez sieci.
 */
export const mergeWithBuiltInSzybkiPomocnik = (
  remoteData: SzybkiPomocnikData | null | undefined,
): SzybkiPomocnikData => {
  const source = remoteData && typeof remoteData === 'object' ? remoteData : {};
  const merged: SzybkiPomocnikData = {};
  const handledKeys = new Set<string>();

  for (const def of BUILT_IN_CATEGORIES) {
    const remoteCategory = source[def.key];
    const hasRemoteTabs = Boolean(remoteCategory?._meta?.tabs?.length);

    if (def.alwaysVisible || remoteCategory) {
      handledKeys.add(def.key);
      merged[def.key] = {
        ...(remoteCategory || {}),
        _meta: {
          key: def.key,
          title: def.title,
          ikona: def.icon,
          tabs: hasRemoteTabs ? [...(remoteCategory?._meta?.tabs || [])] : [],
        },
      };
    }
  }

  // Zachowaj ewentualne całkiem nowe kategorie dodane w przyszłości w arkuszu Google
  for (const key of Object.keys(source)) {
    if (!handledKeys.has(key) && source[key]?._meta) {
      merged[key] = source[key];
    }
  }

  return merged;
};

// Convert CategoryMeta from API/offline store to CategoryConfig for UI
export const categoryMetaToConfig = (meta: CategoryMeta): CategoryConfig => {
  // Priorytet: 1) stała ikona wpisana w aplikację, 2) ikona z arkusza (dla nowych kategorii), 3) domyślna
  let icon: keyof typeof Ionicons.glyphMap;
  if (iconMapping[meta.key]) {
    icon = iconMapping[meta.key];
  } else if (meta.ikona && meta.ikona.trim()) {
    icon = meta.ikona as keyof typeof Ionicons.glyphMap;
  } else {
    icon = DEFAULT_ICON;
  }

  const color = colorMapping[meta.key] || generateColor(meta.title);

  // Use canonical built-in title if known, else capitalize first letter
  const builtIn = getBuiltInCategoryDef(meta.key);
  const title = builtIn
    ? builtIn.title
    : meta.title.charAt(0).toUpperCase() + meta.title.slice(1);

  // Format tab titles - capitalize first letter and replace underscores
  const tabs = (meta.tabs || []).map((tab) => {
    const formattedTitle = tab.title
      .split('_')
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ');
    const lower = formattedTitle.trim().toLowerCase();
    if (meta.key === 'adr' && (lower === 'ostrzeżenia' || lower === 'ostrzezenia')) {
      return { key: tab.key, title: 'Znaki ostrzegawcze ADR' };
    }
    return {
      key: tab.key,
      title: formattedTitle,
    };
  });

  return {
    key: meta.key,
    title,
    icon,
    color,
    tabs,
  };
};

// Get icon for a category key
export const getCategoryIcon = (key: string): keyof typeof Ionicons.glyphMap => {
  return iconMapping[key] || DEFAULT_ICON;
};

// Get color for a category key
export const getCategoryColor = (key: string, title?: string): string => {
  return colorMapping[key] || (title ? generateColor(title) : DEFAULT_COLOR);
};
