import { Ionicons } from '@expo/vector-icons';
import { FavoriteItem } from '../types';
import { CategoryConfig } from './categoryConfig';
import { isTestyKppBiuroItem } from './kppHelpers';
import { isTestyWiedzyPspBiuroItem } from './igoHelpers';

export interface FavoriteVisual {
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  typeLabel: string;
}

/**
 * Moves an element within an array without mutating the original array.
 */
export function moveFavoriteItem<T>(
  items: readonly T[],
  fromIndex: number,
  toIndex: number,
): T[] {
  if (
    fromIndex === toIndex ||
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= items.length ||
    toIndex >= items.length
  ) {
    return [...items];
  }

  const next = [...items];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return next;
}

export function getFavoriteVisual(
  item: FavoriteItem,
  categories: readonly CategoryConfig[],
  primaryColor: string,
): FavoriteVisual {
  switch (item.type) {
    case 'category': {
      const categoryKey = item.id.replace(/^category-/, '');
      const cat = categories.find((c) => c.key === categoryKey);
      return {
        icon: cat?.icon || 'grid',
        color: cat?.color || primaryColor,
        typeLabel: 'Kategoria',
      };
    }
    case 'card': {
      const catKey = item.id.split('-')[1];
      const cat = categories.find((c) => c.key === catKey);
      return {
        icon: cat?.icon || 'card',
        color: cat?.color || primaryColor,
        typeLabel: item.category || 'Karta',
      };
    }
    case 'procedure':
      return {
        icon: 'document-text',
        color: '#E65100',
        typeLabel: 'Procedura',
      };
    case 'biuro': {
      const biuroKey = item.id.replace(/^biuro-/, '');
      if (isTestyKppBiuroItem(biuroKey, item.title)) {
        return {
          icon: 'medkit',
          color: '#2E7D32',
          typeLabel: 'Testy KPP',
        };
      }
      if (isTestyWiedzyPspBiuroItem(biuroKey, item.title)) {
        return {
          icon: 'school',
          color: '#1565C0',
          typeLabel: 'Testy PSP',
        };
      }
      return {
        icon: 'briefcase',
        color: '#1565C0',
        typeLabel: 'Biuro',
      };
    }
    case 'biuro-baza-wiedzy':
      return {
        icon: 'library',
        color: '#1565C0',
        typeLabel: 'Baza Wiedzy',
      };
    case 'biuro-moje-materialy':
      return {
        icon: 'folder-open',
        color: '#00897B',
        typeLabel: 'Biuro',
      };
    case 'biuro-test-sprawnosci':
      return {
        icon: 'fitness',
        color: '#E65100',
        typeLabel: 'Biuro',
      };
    case 'biuro-dokumenty':
      return {
        icon: 'documents',
        color: '#5C6BC0',
        typeLabel: 'Biuro',
      };
    case 'biuro-kalendarz':
      return {
        icon: 'calendar',
        color: '#C8102E',
        typeLabel: 'Kalendarz',
      };
    case 'akcja-karty-ratownicze':
      return {
        icon: 'car-sport',
        color: primaryColor,
        typeLabel: 'Akcja',
      };
    case 'akcja-notatka-kdr':
      return {
        icon: 'create',
        color: primaryColor,
        typeLabel: 'Akcja',
      };
    default:
      return {
        icon: 'star',
        color: primaryColor,
        typeLabel: 'Ulubione',
      };
  }
}

export function navigateToFavorite(
  item: FavoriteItem,
  router: { push: (href: any, options?: { withAnchor?: boolean }) => void },
): void {
  const navOptions = { withAnchor: true };

  switch (item.type) {
    case 'category': {
      const categoryKey = item.id.replace(/^category-/, '');
      router.push(`/akcja/szybki-pomocnik/${categoryKey}`, navOptions);
      break;
    }
    case 'card': {
      if (item.category && item.cardKey) {
        const catKey = item.id.split('-')[1];
        router.push(
          {
            pathname: `/akcja/szybki-pomocnik/${catKey}`,
            params: { tab: item.cardKey },
          },
          navOptions,
        );
      }
      break;
    }
    case 'procedure': {
      if (item.pdfLink) {
        router.push(
          {
            pathname: '/akcja/pdf-viewer',
            params: { url: item.pdfLink, title: item.title },
          },
          navOptions,
        );
      }
      break;
    }
    case 'biuro': {
      const biuroKey = item.id.replace(/^biuro-/, '');
      if (isTestyKppBiuroItem(biuroKey, item.title)) {
        router.push(
          {
            pathname: '/biuro/testy-kpp',
            params: {
              pdfUrl: item.pdfLink || '',
              pdfTitle: item.title || 'Testy KPP',
            },
          },
          navOptions,
        );
        break;
      }
      if (isTestyWiedzyPspBiuroItem(biuroKey, item.title)) {
        router.push(
          {
            pathname: '/biuro/testy-psp',
            params: {
              pdfUrl: item.pdfLink || '',
              pdfTitle: 'Testy wiedzy PSP',
            },
          },
          navOptions,
        );
        break;
      }
      if (item.pdfLink) {
        router.push(
          {
            pathname: '/biuro/pdf-viewer',
            params: { url: item.pdfLink, title: item.title },
          },
          navOptions,
        );
      }
      break;
    }
    case 'biuro-baza-wiedzy':
      router.push(item.route || '/biuro/baza-wiedzy', navOptions);
      break;
    case 'biuro-moje-materialy':
      router.push(item.route || '/biuro/moje-materialy', navOptions);
      break;
    case 'biuro-test-sprawnosci':
      router.push(item.route || '/biuro/test-sprawnosci', navOptions);
      break;
    case 'biuro-dokumenty':
      router.push(item.route || '/biuro/dokumenty', navOptions);
      break;
    case 'biuro-kalendarz':
      router.push(item.route || '/biuro/kalendarz-psp', navOptions);
      break;
    case 'akcja-karty-ratownicze':
      router.push(item.route || '/akcja/karty-ratownicze', navOptions);
      break;
    case 'akcja-notatka-kdr':
      router.push(item.route || '/akcja/historia-akcji', navOptions);
      break;
  }
}
