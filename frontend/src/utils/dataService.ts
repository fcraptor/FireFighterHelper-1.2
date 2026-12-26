import AsyncStorage from '@react-native-async-storage/async-storage';
import axios from 'axios';
import * as FileSystem from 'expo-file-system/legacy';
import { Platform } from 'react-native';
import { SzybkiPomocnikData, ContentItem, SubItem, AboutAppData } from '../types';
import { mergeWithBuiltInSzybkiPomocnik } from './categoryConfig';
import { devError, devLog, devWarn } from './devLog';

// Google Sheets configuration - direct access without backend
const GOOGLE_SHEET_ID = '1hy7Mfdwf8QxF59XT64eSp0EgctMTy7hO9oXoYUyRXZA';

const CACHE_KEYS = {
  SZYBKI_POMOCNIK: '@firefighter_szybki_pomocnik',
  PROCEDURY: '@firefighter_procedury',
  BIURO: '@firefighter_biuro',
  LEGACY_CALCULATORS: '@firefighter_calculators',
  LEGACY_CALCULATOR_FIELDS: '@firefighter_calculator_fields',
  LEGACY_CALCULATOR_RESULTS: '@firefighter_calculator_results',
  LEGACY_CALCULATOR_TABLES: '@firefighter_calculator_tables',
  LEGACY_CALCULATOR_TABLE_ROWS: '@firefighter_calculator_table_rows',
  LEGACY_CALCULATOR_TABLE_MATRIX: '@firefighter_calculator_table_matrix',
  ABOUT_APP: '@firefighter_about_app',
  CATEGORIES: '@firefighter_categories',
  LAST_SYNC: '@firefighter_last_sync',
  HAS_INITIAL_DATA: '@firefighter_has_initial_data',
};

const OFFLINE_DOWNLOAD_TIMEOUT_MS = 20000;

const readCachedJson = async <T>(key: string): Promise<T | null> => {
  try {
    const raw = await AsyncStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch (error) {
    devWarn(`Corrupted AsyncStorage cache for ${key}, clearing entry:`, error);
    try {
      await AsyncStorage.removeItem(key);
    } catch {}
    return null;
  }
};

const fsAny = FileSystem as any;
const OFFLINE_ROOT = `${fsAny.documentDirectory || fsAny.cacheDirectory || ''}firefighter-offline`;
const OFFLINE_IMAGES_DIR = `${OFFLINE_ROOT}/images`;
const OFFLINE_PDFS_DIR = `${OFFLINE_ROOT}/pdfs`;

// Helper function to get CSV URL for a sheet
const getSheetCsvUrl = (sheetName: string): string => {
  return `https://docs.google.com/spreadsheets/d/${GOOGLE_SHEET_ID}/gviz/tq?tqx=out:csv&sheet=${sheetName}`;
};

const extractDriveFileId = (url: string): string | null => {
  if (!url) return null;

  let match = url.match(/drive\.google\.com\/file\/d\/([^/]+)/);
  if (match) return match[1];

  match = url.match(/drive\.google\.com\/open\?id=([^&]+)/);
  if (match) return match[1];

  match = url.match(/[?&]id=([^&]+)/);
  if (match) return match[1];

  return null;
};

const getDriveDownloadUrl = (url: string): string => {
  const fileId = extractDriveFileId(url);
  if (!fileId) return url;
  return `https://drive.google.com/uc?export=download&id=${fileId}`;
};

const getDriveViewUrl = (url: string): string => {
  const fileId = extractDriveFileId(url);
  if (!fileId) return url;
  return `https://drive.google.com/file/d/${fileId}/view?usp=sharing`;
};

const hashString = (value: string): string => {
  let hash = 0;
  for (let i = 0; i < value.length; i += 1) {
    hash = (hash << 5) - hash + value.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash).toString(36);
};

const ensureOfflineDirectories = async (): Promise<void> => {
  const [imagesInfo, pdfsInfo] = await Promise.all([
    FileSystem.getInfoAsync(OFFLINE_IMAGES_DIR),
    FileSystem.getInfoAsync(OFFLINE_PDFS_DIR),
  ]);

  if (!imagesInfo.exists) {
    await FileSystem.makeDirectoryAsync(OFFLINE_IMAGES_DIR, { intermediates: true });
  }

  if (!pdfsInfo.exists) {
    await FileSystem.makeDirectoryAsync(OFFLINE_PDFS_DIR, { intermediates: true });
  }
};

const isPdfFile = async (uri: string): Promise<boolean> => {
  try {
    const sample = await FileSystem.readAsStringAsync(uri, {
      encoding: FileSystem.EncodingType.Base64,
      length: 128,
      position: 0,
    });
    return sample.startsWith('JVBERi');
  } catch {
    return false;
  }
};

const isValidImageFile = async (uri: string): Promise<boolean> => {
  try {
    const info = await FileSystem.getInfoAsync(uri);
    if (!info.exists || ('size' in info && typeof info.size === 'number' && info.size < 32)) {
      return false;
    }
    const sample = await FileSystem.readAsStringAsync(uri, {
      encoding: FileSystem.EncodingType.Base64,
      length: 64,
      position: 0,
    });
    // Reject HTML error/login pages saved with an image extension
    // '<!DO' -> 'PCFET', '<htm' -> 'PGh0b', '<HTM' -> 'PEhUT'
    if (
      sample.startsWith('PCFET') ||
      sample.startsWith('PGh0b') ||
      sample.startsWith('PEhUT')
    ) {
      return false;
    }
    return sample.length > 0;
  } catch {
    return false;
  }
};

const buildOfflineTargetUri = (sourceUrl: string, directory: string, fallbackExtension: string): string => {
  const cleanUrl = sourceUrl.split('?')[0];
  const extensionMatch = cleanUrl.match(/\.(jpg|jpeg|png|webp|pdf)$/i);
  const extension = extensionMatch ? `.${extensionMatch[1].toLowerCase()}` : fallbackExtension;
  return `${directory}/${hashString(sourceUrl)}${extension}`;
};

const isValidOfflineFile = async (uri: string, fallbackExtension: string): Promise<boolean> => {
  if (fallbackExtension === '.pdf') {
    return isPdfFile(uri);
  }
  return isValidImageFile(uri);
};

const resolveCachedOfflineFile = async (
  sourceUrl: string,
  directory: string,
  fallbackExtension: string,
): Promise<string> => {
  if (!sourceUrl || sourceUrl.startsWith('file://') || Platform.OS === 'web') {
    return sourceUrl;
  }

  try {
    const targetUri = buildOfflineTargetUri(sourceUrl, directory, fallbackExtension);
    const fileInfo = await FileSystem.getInfoAsync(targetUri);
    if (fileInfo.exists && (await isValidOfflineFile(targetUri, fallbackExtension))) {
      return targetUri;
    }
  } catch {
    // Fall back to remote URL
  }

  return sourceUrl;
};

const downloadFileIfNeeded = async (
  sourceUrl: string,
  directory: string,
  fallbackExtension: string,
): Promise<string> => {
  if (!sourceUrl || sourceUrl.startsWith('file://')) return sourceUrl;
  if (Platform.OS === 'web') return sourceUrl;

  try {
    await ensureOfflineDirectories();

    const targetUri = buildOfflineTargetUri(sourceUrl, directory, fallbackExtension);
    const fileInfo = await FileSystem.getInfoAsync(targetUri);
    if (fileInfo.exists) {
      if (await isValidOfflineFile(targetUri, fallbackExtension)) {
        return targetUri;
      }
      await FileSystem.deleteAsync(targetUri, { idempotent: true });
    }

    const resumable = FileSystem.createDownloadResumable(sourceUrl, targetUri);
    let timeoutId: ReturnType<typeof setTimeout> | null = null;
    const downloadResult = await Promise.race([
      resumable.downloadAsync(),
      new Promise<null>((resolve) => {
        timeoutId = setTimeout(() => {
          resumable.pauseAsync().catch(() => {});
          resolve(null);
        }, OFFLINE_DOWNLOAD_TIMEOUT_MS);
      }),
    ]);
    if (timeoutId) clearTimeout(timeoutId);

    const statusOk = Boolean(downloadResult && downloadResult.status >= 200 && downloadResult.status < 300);
    const contentOk = statusOk && Boolean(downloadResult?.uri) && (await isValidOfflineFile(downloadResult!.uri, fallbackExtension));

    if (!contentOk) {
      await FileSystem.deleteAsync(downloadResult?.uri || targetUri, { idempotent: true });
      return fallbackExtension === '.pdf' ? getDriveViewUrl(sourceUrl) : sourceUrl;
    }

    return downloadResult!.uri;
  } catch (error) {
    devWarn(`Failed to download offline file (${sourceUrl}):`, error);
    return fallbackExtension === '.pdf' ? getDriveViewUrl(sourceUrl) : sourceUrl;
  }
};

type LocalizeMode = 'download' | 'cache-only';

const localizeAssetUrl = async (
  sourceUrl: string,
  directory: string,
  fallbackExtension: string,
  mode: LocalizeMode,
): Promise<string> => {
  if (mode === 'cache-only') {
    return resolveCachedOfflineFile(sourceUrl, directory, fallbackExtension);
  }
  return downloadFileIfNeeded(sourceUrl, directory, fallbackExtension);
};

const localizeSubItems = async (
  items?: SubItem[],
  mode: LocalizeMode = 'download',
): Promise<{ items?: SubItem[]; imageCount: number; pdfCount: number }> => {
  if (!items || items.length === 0) {
    return { items, imageCount: 0, pdfCount: 0 };
  }

  let imageCount = 0;
  let pdfCount = 0;

  const localizedItems = await Promise.all(items.map(async (item) => {
    if (item.type === 'image' && item.url) {
      const resolvedUrl = await localizeAssetUrl(getFullImageUrl(item.url), OFFLINE_IMAGES_DIR, '.jpg', mode);
      if (resolvedUrl.startsWith('file://')) imageCount += 1;
      return {
        ...item,
        url: resolvedUrl,
      };
    }

    if (item.type === 'pdf_link' && item.url) {
      const resolvedUrl = await localizeAssetUrl(getDriveDownloadUrl(item.url), OFFLINE_PDFS_DIR, '.pdf', mode);
      if (resolvedUrl.startsWith('file://')) pdfCount += 1;
      return {
        ...item,
        url: resolvedUrl,
      };
    }

    return item;
  }));

  return { items: localizedItems, imageCount, pdfCount };
};

const localizeContentItem = async (
  content: ContentItem,
  mode: LocalizeMode = 'download',
): Promise<{ content: ContentItem; imageCount: number; pdfCount: number }> => {
  let imageCount = 0;
  let pdfCount = 0;
  const subItemsResult = await localizeSubItems(content.sub_items, mode);

  imageCount += subItemsResult.imageCount;
  pdfCount += subItemsResult.pdfCount;

  if (content.type === 'image') {
    const resolvedUrl = await localizeAssetUrl(getFullImageUrl(content.url), OFFLINE_IMAGES_DIR, '.jpg', mode);
    if (resolvedUrl.startsWith('file://')) imageCount += 1;
    return {
      content: {
        ...content,
        url: resolvedUrl,
        sub_items: subItemsResult.items,
      },
      imageCount,
      pdfCount,
    };
  }

  if (content.type === 'images') {
    const urls = await Promise.all(content.urls.map(async (imageItem) => {
      const resolvedUrl = await localizeAssetUrl(getFullImageUrl(imageItem.url), OFFLINE_IMAGES_DIR, '.jpg', mode);
      if (resolvedUrl.startsWith('file://')) imageCount += 1;
      return {
        ...imageItem,
        url: resolvedUrl,
      };
    }));

    return {
      content: {
        ...content,
        urls,
        sub_items: subItemsResult.items,
      },
      imageCount,
      pdfCount,
    };
  }

  if (content.type === 'mixed') {
    const items = await Promise.all(content.items.map(async (item) => {
      if (item.type === 'image' && item.url) {
        const resolvedUrl = await localizeAssetUrl(getFullImageUrl(item.url), OFFLINE_IMAGES_DIR, '.jpg', mode);
        if (resolvedUrl.startsWith('file://')) imageCount += 1;
        return {
          ...item,
          url: resolvedUrl,
        };
      }

      return item;
    }));

    return {
      content: {
        ...content,
        items,
        sub_items: subItemsResult.items,
      },
      imageCount,
      pdfCount,
    };
  }

  if (content.type === 'pdf_link') {
    const resolvedUrl = await localizeAssetUrl(getDriveDownloadUrl(content.url), OFFLINE_PDFS_DIR, '.pdf', mode);
    if (resolvedUrl.startsWith('file://')) pdfCount += 1;
    return {
      content: {
        ...content,
        url: resolvedUrl,
        sub_items: subItemsResult.items,
      },
      imageCount,
      pdfCount,
    };
  }

  return {
    content: {
      ...content,
      sub_items: subItemsResult.items,
    },
    imageCount,
    pdfCount,
  };
};

const localizeSzybkiPomocnikData = async (
  rawData: SzybkiPomocnikData,
  mode: LocalizeMode,
): Promise<{ data: SzybkiPomocnikData; imageCount: number; pdfCount: number }> => {
  const localized = JSON.parse(JSON.stringify(rawData)) as SzybkiPomocnikData;
  let imageCount = 0;
  let pdfCount = 0;

  for (const categoryKey of Object.keys(localized)) {
    const categoryData = localized[categoryKey];
    const contentKeys = Object.keys(categoryData).filter((key) => key !== '_meta');

    for (const contentKey of contentKeys) {
      const content = categoryData[contentKey] as ContentItem | undefined;
      if (!content || typeof content !== 'object' || !('type' in content)) continue;

      const result = await localizeContentItem(content, mode);
      categoryData[contentKey] = result.content;
      imageCount += result.imageCount;
      pdfCount += result.pdfCount;
    }
  }

  return { data: localized, imageCount, pdfCount };
};

const localizeProceduryData = async (
  proceduryData: any[],
  mode: LocalizeMode,
): Promise<{ data: any[]; pdfCount: number }> => {
  let pdfCount = 0;
  const localized = await Promise.all(proceduryData.map(async (procedure) => {
    const resolvedUrl = await localizeAssetUrl(getDriveDownloadUrl(procedure.pdf_link), OFFLINE_PDFS_DIR, '.pdf', mode);
    if (resolvedUrl.startsWith('file://')) pdfCount += 1;
    return {
      ...procedure,
      pdf_link: resolvedUrl,
    };
  }));

  return { data: localized, pdfCount };
};

// Helper function to convert Google Drive links to direct image URLs
const convertGDriveUrl = (url: string): string => {
  if (!url) return '';
  
  // Extract file ID from various Google Drive URL formats
  let fileId: string | null = null;
  
  // Format: https://drive.google.com/file/d/FILE_ID/view?usp=...
  let match = url.match(/drive\.google\.com\/file\/d\/([^/]+)/);
  if (match) {
    fileId = match[1];
  }
  
  // Format: https://drive.google.com/open?id=FILE_ID
  if (!fileId) {
    match = url.match(/drive\.google\.com\/open\?id=([^&]+)/);
    if (match) {
      fileId = match[1];
    }
  }
  
  // Format: https://drive.google.com/uc?export=view&id=FILE_ID or id=FILE_ID
  if (!fileId) {
    match = url.match(/[?&]id=([^&]+)/);
    if (match) {
      fileId = match[1];
    }
  }
  
  if (fileId) {
    // Use Google Drive thumbnail/export URL - more reliable for mobile
    // The 's0' parameter means full size, no cropping
    return `https://drive.google.com/thumbnail?id=${fileId}&sz=s1000`;
  }
  
  return url;
};

// Robust CSV parser that handles multiline quoted values
const parseCSV = (csvText: string): Record<string, string>[] => {
  const result: Record<string, string>[] = [];
  const rows: string[][] = [];
  
  let currentRow: string[] = [];
  let currentCell = '';
  let inQuotes = false;
  
  // Parse entire CSV character by character
  for (let i = 0; i < csvText.length; i++) {
    const char = csvText[i];
    const nextChar = csvText[i + 1];
    
    if (char === '"') {
      if (inQuotes && nextChar === '"') {
        // Escaped quote
        currentCell += '"';
        i++;
      } else {
        // Toggle quote mode
        inQuotes = !inQuotes;
      }
    } else if (char === ',' && !inQuotes) {
      // End of cell
      currentRow.push(currentCell.trim());
      currentCell = '';
    } else if ((char === '\n' || (char === '\r' && nextChar === '\n')) && !inQuotes) {
      // End of row
      if (char === '\r') i++; // Skip \n in \r\n
      currentRow.push(currentCell.trim());
      if (currentRow.some(cell => cell !== '')) {
        rows.push(currentRow);
      }
      currentRow = [];
      currentCell = '';
    } else if (char === '\r' && !inQuotes) {
      // End of row (old Mac style)
      currentRow.push(currentCell.trim());
      if (currentRow.some(cell => cell !== '')) {
        rows.push(currentRow);
      }
      currentRow = [];
      currentCell = '';
    } else {
      currentCell += char;
    }
  }
  
  // Don't forget last cell/row
  if (currentCell || currentRow.length > 0) {
    currentRow.push(currentCell.trim());
    if (currentRow.some(cell => cell !== '')) {
      rows.push(currentRow);
    }
  }
  
  if (rows.length < 2) return [];
  
  const headers = rows[0];
  
  for (let i = 1; i < rows.length; i++) {
    const row: Record<string, string> = {};
    headers.forEach((header, index) => {
      row[header.trim()] = rows[i][index] || '';
    });
    result.push(row);
  }
  
  return result;
};

// Parse szybki_pomocnik CSV data
const parseSzybkiPomocnikCSV = (csvText: string): SzybkiPomocnikData => {
  const rows = parseCSV(csvText);
  const result: SzybkiPomocnikData = {};
  const subItems: Record<string, Record<string, SubItem[]>> = {};
  
  for (const row of rows) {
    const kategoria = row['kategoria']?.trim() || '';
    const klucz = row['klucz']?.trim() || '';
    const typ = (row['typ']?.trim() || '').toLowerCase();
    const tresc = row['tresc']?.trim() || '';
    const etykieta = row['etykieta']?.trim() || '';
    const tytul = row['tytul']?.trim() || '';
    const ikona = row['ikona']?.trim() || '';
    
    if (!kategoria || !klucz || !typ) continue;
    
    // Normalize category key
    const kategoriaKey = kategoria
      .toLowerCase()
      .replace(/ł/g, 'l')
      .replace(/ą/g, 'a')
      .replace(/ę/g, 'e')
      .replace(/ó/g, 'o')
      .replace(/ś/g, 's')
      .replace(/ć/g, 'c')
      .replace(/ż/g, 'z')
      .replace(/ź/g, 'z')
      .replace(/ń/g, 'n')
      .replace(/ /g, '_');
    
    // Initialize category if needed
    if (!result[kategoriaKey]) {
      result[kategoriaKey] = {
        _meta: {
          title: kategoria,
          key: kategoriaKey,
          tabs: [],
          ikona: ikona || 'folder-outline', // Take icon from first row of category
        },
      };
    } else if (ikona && result[kategoriaKey] && result[kategoriaKey]._meta && !result[kategoriaKey]._meta.ikona) {
      // If first row didn't have icon but this one does, use it
      result[kategoriaKey]._meta.ikona = ikona;
    }
    
    // Check if this is a sub-item (contains dot)
    if (klucz.includes('.')) {
      const [parentKey, subKey] = klucz.split('.', 2);
      
      if (!subItems[kategoriaKey]) {
        subItems[kategoriaKey] = {};
      }
      if (!subItems[kategoriaKey][parentKey]) {
        subItems[kategoriaKey][parentKey] = [];
      }
      
      const subContent: SubItem = {
        key: subKey,
        label: etykieta || subKey.toUpperCase().replace(/_/g, ' '),
        type: typ === 'image' ? 'image' : typ === 'pdf_link' || typ === 'pdf' ? 'pdf_link' : 'text',
      };
      
      if (typ === 'image') {
        subContent.url = convertGDriveUrl(tresc);
      } else if (typ === 'pdf_link' || typ === 'pdf') {
        let pdfUrl = tresc;
        const pdfMatch = tresc.match(/(?:\/d\/|[?&]id=)([^/&]+)/);
        if (pdfMatch) {
          pdfUrl = `https://drive.google.com/uc?export=download&id=${pdfMatch[1]}`;
        }
        subContent.url = pdfUrl;
      } else {
        subContent.content = tresc;
      }
      
      subItems[kategoriaKey][parentKey].push(subContent);
      continue;
    }
    
    // Add tab to metadata
    const tabExists = result[kategoriaKey]._meta!.tabs.some(t => t.key === klucz);
    if (!tabExists) {
      result[kategoriaKey]._meta!.tabs.push({
        key: klucz,
        title: etykieta || klucz,
      });
    }
    
    // Create content item
    if (typ === 'image') {
      const imageUrl = convertGDriveUrl(tresc);
      
      // Check if key already exists (multiple items - need mixed content)
      if (result[kategoriaKey][klucz]) {
        const existing = result[kategoriaKey][klucz] as ContentItem;
        if (existing.type === 'image') {
          // Convert to images array
          (result[kategoriaKey][klucz] as any) = {
            type: 'images',
            urls: [
              { url: existing.url, title: (existing as any).title || '' },
              { url: imageUrl, title: tytul },
            ],
            sub_items: existing.sub_items,
          };
        } else if (existing.type === 'images') {
          (existing as any).urls.push({ url: imageUrl, title: tytul });
        } else if (existing.type === 'text') {
          // Text exists, now adding image - convert to mixed
          (result[kategoriaKey][klucz] as any) = {
            type: 'mixed',
            items: [
              { type: 'text', content: existing.content },
              { type: 'image', url: imageUrl, title: tytul },
            ],
          };
        } else if (existing.type === 'mixed') {
          // Already mixed, add image
          (existing as any).items.push({ type: 'image', url: imageUrl, title: tytul });
        }
      } else {
        result[kategoriaKey][klucz] = {
          type: 'image',
          url: imageUrl,
          title: tytul,
        } as ContentItem;
      }
    } else if (typ === 'pdf_link' || typ === 'pdf') {
      let pdfUrl = tresc;
      const pdfMatch = tresc.match(/(?:\/d\/|[?&]id=)([^/&]+)/);
      if (pdfMatch) {
        pdfUrl = `https://drive.google.com/uc?export=download&id=${pdfMatch[1]}`;
      }
      result[kategoriaKey][klucz] = {
        type: 'pdf_link',
        url: pdfUrl,
      } as ContentItem;
    } else if (typ === 'kalkulator' || typ === 'calculator') {
      result[kategoriaKey][klucz] = {
        type: 'calculator',
        calculator_id: tresc,
      } as ContentItem;
    } else {
      // Text type - check if entry exists
      if (result[kategoriaKey][klucz]) {
        const existing = result[kategoriaKey][klucz] as ContentItem;
        if (existing.type === 'text') {
          // Append text
          (existing as any).content += '\n\n' + tresc;
        } else if (existing.type === 'image') {
          // Image exists, adding text - convert to mixed
          (result[kategoriaKey][klucz] as any) = {
            type: 'mixed',
            items: [
              { type: 'image', url: existing.url, title: (existing as any).title || '' },
              { type: 'text', content: tresc },
            ],
          };
        } else if (existing.type === 'mixed') {
          // Already mixed, add text
          (existing as any).items.push({ type: 'text', content: tresc });
        }
      } else {
        result[kategoriaKey][klucz] = {
          type: 'text',
          content: tresc,
        } as ContentItem;
      }
    }
  }
  
  // Merge sub-items into main items
  for (const kategoriaKey in subItems) {
    for (const parentKey in subItems[kategoriaKey]) {
      if (result[kategoriaKey] && result[kategoriaKey][parentKey]) {
        (result[kategoriaKey][parentKey] as any).sub_items = subItems[kategoriaKey][parentKey];
      }
    }
  }
  
  return result;
};

// Parse procedury CSV data
const parseProceduryCSV = (csvText: string): any[] => {
  const rows = parseCSV(csvText);
  return rows.map(row => {
    const pdfLink = row['pdf_link'] || '';
    let processedPdfLink = pdfLink;
    const pdfMatch = pdfLink.match(/(?:\/d\/|[?&]id=)([^/&]+)/);
    if (pdfMatch) {
      processedPdfLink = `https://drive.google.com/uc?export=download&id=${pdfMatch[1]}`;
    }

    return {
      tytul: row['tytul'] || '',
      pdf_link: processedPdfLink,
      ikona: row['ikona']?.trim() || 'document-text', // Default icon
    };
  }).filter(item => item.tytul && item.pdf_link);
};

// Parse About App CSV data (O_Aplikacji sheet)
const parseAboutAppCSV = (csvText: string): AboutAppData => {
  const rows = parseCSV(csvText);
  
  // Default values
  const result: AboutAppData = {
    tytul: 'FireFighter Helper',
    wersja: '1.0.0',
    opis: 'Podręcznik PSP/OSP dla strażaków',
    kontakt: '',
  };
  
  // The sheet should have columns: Tytuł, Wersja, Opis, Kontakt
  // Take the first row of data
  if (rows.length > 0) {
    const row = rows[0];
    // Try different column name variations (Polish characters)
    result.tytul = row['Tytuł'] || row['Tytul'] || row['tytul'] || result.tytul;
    result.wersja = row['Wersja'] || row['wersja'] || result.wersja;
    result.opis = row['Opis'] || row['opis'] || result.opis;
    result.kontakt = row['Kontakt'] || row['kontakt'] || result.kontakt;
  }
  
  return result;
};

// Parse biuro CSV data
const parseBiuroCSV = (csvText: string): any => {
  const rows = parseCSV(csvText);
  const result: Record<string, any> = {};
  
  // Look for subtitle row (first row with podtytul_AKCJA or podtytul_BIURO)
  let subtitles: { akcja?: string; biuro?: string } = {};
  
  for (const row of rows) {
    // Check for subtitle columns
    const podtytulAkcja = row['podtytul_AKCJA']?.trim();
    const podtytulBiuro = row['podtytul_BIURO']?.trim();
    
    if (podtytulAkcja || podtytulBiuro) {
      subtitles = {
        akcja: podtytulAkcja || subtitles.akcja,
        biuro: podtytulBiuro || subtitles.biuro,
      };
    }
    
    const klucz = row['klucz']?.trim() || '';
    const tytul = row['tytul']?.trim() || '';
    const podTytul = row['pod_tytul']?.trim() || row['pod_tutul']?.trim() || ''; // Handle typo in sheet
    const pdfLink = row['pdf_link']?.trim() || '';
    const ikona = row['ikona']?.trim() || '';
    
    // Ignore internal metadata rows (e.g. subtitle rows or other helper rows)
    if (!klucz || klucz.startsWith('_')) continue;
    
    // Skip entries without valid PDF link
    if (!pdfLink || pdfLink === 'brak') continue;
    
    // Convert Google Drive link to direct download format
    let processedPdfLink = pdfLink;
    const pdfMatch = pdfLink.match(/(?:\/d\/|[?&]id=)([^/&]+)/);
    if (pdfMatch) {
      processedPdfLink = `https://drive.google.com/uc?export=download&id=${pdfMatch[1]}`;
    }
    
    result[klucz] = {
      tytul,
      pod_tytul: podTytul,
      pdf_link: processedPdfLink,
      ikona: ikona || 'document-text', // Default icon if not specified
    };
  }
  
  // Add subtitles to result
  result['_subtitles'] = subtitles;
  
  return result;
};

// Get main page subtitles from biuro data
export interface MainPageSubtitles {
  akcja: string;
  biuro: string;
}

export const fetchMainPageSubtitles = async (): Promise<MainPageSubtitles> => {
  try {
    const biuroData = await fetchBiuro();
    const subtitles = biuroData?._subtitles || {};
    
    return {
      akcja: subtitles.akcja || 'Szybki pomocnik, procedury',
      biuro: subtitles.biuro || 'Testy, pogadanki',
    };
  } catch (error) {
    devError('Error fetching subtitles:', error);
    return {
      akcja: 'Szybki pomocnik, procedury',
      biuro: 'Testy, pogadanki',
    };
  }
};

// Fetch data from Google Sheets
const fetchFromGoogleSheets = async (sheetName: string): Promise<string> => {
  const url = getSheetCsvUrl(sheetName);
  const response = await axios.get(url, { 
    timeout: 15000,
    responseType: 'text',
  });
  return response.data;
};

// Check if we have any cached data
export const hasInitialData = async (): Promise<boolean> => {
  try {
    const hasData = await AsyncStorage.getItem(CACHE_KEYS.HAS_INITIAL_DATA);
    return hasData === 'true';
  } catch {
    return false;
  }
};

// Mark that we have initial data
const setHasInitialData = async (): Promise<void> => {
  await AsyncStorage.setItem(CACHE_KEYS.HAS_INITIAL_DATA, 'true');
};

// Fetch szybki pomocnik data (offline-first: built-in categories are always present even if Google Sheets is empty or offline)
export const fetchSzybkiPomocnik = async (forceRefresh = false): Promise<SzybkiPomocnikData> => {
  if (!forceRefresh) {
    const cached = await readCachedJson<SzybkiPomocnikData>(CACHE_KEYS.SZYBKI_POMOCNIK);
    if (cached) {
      return mergeWithBuiltInSzybkiPomocnik(cached);
    }
  }

  try {
    // Fetch from Google Sheets
    const csvText = await fetchFromGoogleSheets('szybki_pomocnik');
    const parsed = parseSzybkiPomocnikCSV(csvText);
    // Preserve already downloaded offline files so background sync never breaks offline mode
    const { data } = await localizeSzybkiPomocnikData(parsed, 'cache-only');
    const merged = mergeWithBuiltInSzybkiPomocnik(data);
    
    // Cache the merged data
    await AsyncStorage.setItem(CACHE_KEYS.SZYBKI_POMOCNIK, JSON.stringify(merged));
    await AsyncStorage.setItem(CACHE_KEYS.LAST_SYNC, new Date().toISOString());
    await setHasInitialData();
    
    return merged;
  } catch (error) {
    devError('Error fetching szybki pomocnik:', error);
    const cached = await readCachedJson<SzybkiPomocnikData>(CACHE_KEYS.SZYBKI_POMOCNIK);
    return mergeWithBuiltInSzybkiPomocnik(cached);
  }
};

// Fetch procedury data
export const fetchProcedury = async (forceRefresh = false): Promise<any[] | null> => {
  if (!forceRefresh) {
    const cached = await readCachedJson<any[]>(CACHE_KEYS.PROCEDURY);
    if (cached) {
      return cached;
    }
  }

  try {
    const csvText = await fetchFromGoogleSheets('procedury');
    const parsed = parseProceduryCSV(csvText);
    // Preserve already downloaded offline PDFs so background sync never breaks offline mode
    const { data } = await localizeProceduryData(parsed, 'cache-only');
    
    await AsyncStorage.setItem(CACHE_KEYS.PROCEDURY, JSON.stringify(data));
    
    return data;
  } catch (error) {
    devError('Error fetching procedury:', error);
    return await readCachedJson<any[]>(CACHE_KEYS.PROCEDURY);
  }
};

// Fetch biuro data
export const fetchBiuro = async (forceRefresh = false): Promise<any | null> => {
  if (!forceRefresh) {
    const cached = await readCachedJson<any>(CACHE_KEYS.BIURO);
    if (cached) {
      return cached;
    }
  }

  try {
    const csvText = await fetchFromGoogleSheets('biuro');
    const data = parseBiuroCSV(csvText);
    
    await AsyncStorage.setItem(CACHE_KEYS.BIURO, JSON.stringify(data));
    
    return data;
  } catch (error) {
    devError('Error fetching biuro:', error);
    return await readCachedJson<any>(CACHE_KEYS.BIURO);
  }
};

export const fetchAboutApp = async (forceRefresh = false): Promise<AboutAppData> => {
  const defaultData: AboutAppData = {
    tytul: 'FireFighter Helper',
    wersja: '1.0.0',
    opis: 'Podręcznik PSP/OSP dla strażaków',
    kontakt: '',
  };

  if (!forceRefresh) {
    const cached = await readCachedJson<AboutAppData>(CACHE_KEYS.ABOUT_APP);
    if (cached) {
      return cached;
    }
  }

  try {
    const csvText = await fetchFromGoogleSheets('O_Aplikacji');
    const data = parseAboutAppCSV(csvText);
    await AsyncStorage.setItem(CACHE_KEYS.ABOUT_APP, JSON.stringify(data));
    return data;
  } catch (error) {
    devError('Error fetching about app data:', error);
    const cached = await readCachedJson<AboutAppData>(CACHE_KEYS.ABOUT_APP);
    return cached ?? defaultData;
  }
};

// Category metadata interface
export interface CategoryMeta {
  key: string;
  title: string;
  tabs: { key: string; title: string }[];
  ikona?: string; // Optional icon from spreadsheet
}

const extractCategoriesFromData = (data: SzybkiPomocnikData): CategoryMeta[] => {
  const categories: CategoryMeta[] = [];
  for (const key in data) {
    const categoryData = data[key];
    if (categoryData?._meta) {
      categories.push({
        key: categoryData._meta.key,
        title: categoryData._meta.title,
        tabs: categoryData._meta.tabs,
        ikona: categoryData._meta.ikona,
      });
    }
  }
  return categories;
};

// Fetch categories (extracted from szybki_pomocnik data merged with built-in offline categories)
export const fetchCategories = async (forceRefresh = false): Promise<CategoryMeta[]> => {
  try {
    const data = await fetchSzybkiPomocnik(forceRefresh);
    const categories = extractCategoriesFromData(data);
    
    // Cache categories
    await AsyncStorage.setItem(CACHE_KEYS.CATEGORIES, JSON.stringify(categories));
    
    return categories;
  } catch (error) {
    devError('Error fetching categories:', error);
    
    try {
      const cached = await AsyncStorage.getItem(CACHE_KEYS.SZYBKI_POMOCNIK);
      if (cached) {
        return extractCategoriesFromData(mergeWithBuiltInSzybkiPomocnik(JSON.parse(cached)));
      }
    } catch {}
    
    return extractCategoriesFromData(mergeWithBuiltInSzybkiPomocnik(null));
  }
};

// Sync all data
export const syncAllData = async (): Promise<boolean> => {
  try {
    await Promise.all([
      fetchSzybkiPomocnik(true),
      fetchProcedury(true),
      fetchBiuro(true),
      fetchAboutApp(true),
    ]);
    return true;
  } catch (error) {
    devError('Error syncing data:', error);
    return false;
  }
};

export const downloadAkcjaDataForOffline = async (): Promise<{ success: boolean; imageCount: number; pdfCount: number }> => {
  try {
    const [szybkiPomocnikData, proceduryData] = await Promise.all([
      fetchSzybkiPomocnik(true),
      fetchProcedury(true),
      fetchBiuro(true),
      fetchAboutApp(true),
    ]);

    if (!szybkiPomocnikData || !proceduryData) {
      return { success: false, imageCount: 0, pdfCount: 0 };
    }

    const localizedSzybki = await localizeSzybkiPomocnikData(szybkiPomocnikData, 'download');
    const localizedProc = await localizeProceduryData(proceduryData, 'download');

    await AsyncStorage.multiSet([
      [CACHE_KEYS.SZYBKI_POMOCNIK, JSON.stringify(localizedSzybki.data)],
      [CACHE_KEYS.PROCEDURY, JSON.stringify(localizedProc.data)],
      [CACHE_KEYS.LAST_SYNC, new Date().toISOString()],
      [CACHE_KEYS.HAS_INITIAL_DATA, 'true'],
    ]);

    return {
      success: true,
      imageCount: localizedSzybki.imageCount,
      pdfCount: localizedSzybki.pdfCount + localizedProc.pdfCount,
    };
  } catch (error) {
    devError('Error downloading Akcja data for offline:', error);
    return { success: false, imageCount: 0, pdfCount: 0 };
  }
};

// Background refresh - loads cache first, then updates in background
export const refreshDataInBackground = async (): Promise<void> => {
  try {
    await syncAllData();
  } catch {
    devLog('Background refresh failed, using cached data');
  }
};

// Get last sync time
export const getLastSyncTime = async (): Promise<string | null> => {
  return await AsyncStorage.getItem(CACHE_KEYS.LAST_SYNC);
};

// Clear cache (AsyncStorage + downloaded offline files on disk)
export const clearCache = async (): Promise<void> => {
  await AsyncStorage.multiRemove([
    CACHE_KEYS.SZYBKI_POMOCNIK,
    CACHE_KEYS.PROCEDURY,
    CACHE_KEYS.BIURO,
    CACHE_KEYS.LEGACY_CALCULATORS,
    CACHE_KEYS.LEGACY_CALCULATOR_FIELDS,
    CACHE_KEYS.LEGACY_CALCULATOR_RESULTS,
    CACHE_KEYS.LEGACY_CALCULATOR_TABLES,
    CACHE_KEYS.LEGACY_CALCULATOR_TABLE_ROWS,
    CACHE_KEYS.LEGACY_CALCULATOR_TABLE_MATRIX,
    CACHE_KEYS.ABOUT_APP,
    CACHE_KEYS.CATEGORIES,
    CACHE_KEYS.LAST_SYNC,
    CACHE_KEYS.HAS_INITIAL_DATA,
  ]);

  if (Platform.OS !== 'web') {
    try {
      await FileSystem.deleteAsync(OFFLINE_ROOT, { idempotent: true });
    } catch (error) {
      devWarn('Error clearing offline files directory:', error);
    }
  }
};

const getDirectorySizeBytes = async (dirUri: string): Promise<number> => {
  try {
    const info = await FileSystem.getInfoAsync(dirUri);
    if (!info.exists) return 0;
    if (!info.isDirectory) {
      return 'size' in info && typeof info.size === 'number' ? info.size : 0;
    }

    const entries = await FileSystem.readDirectoryAsync(dirUri);
    let total = 0;
    for (const entry of entries) {
      total += await getDirectorySizeBytes(`${dirUri}/${entry}`);
    }
    return total;
  } catch {
    return 0;
  }
};

export const getOfflineStorageSizeBytes = async (): Promise<number> => {
  if (Platform.OS === 'web') return 0;
  return getDirectorySizeBytes(OFFLINE_ROOT);
};

export const formatStorageSize = (bytes: number): string => {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(kb >= 100 ? 0 : 1).replace('.', ',')} KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(mb >= 100 ? 0 : 1).replace('.', ',')} MB`;
};

// Helper to get full image URL - converts any Google Drive format to working thumbnail URL
export const getFullImageUrl = (url: string): string => {
  if (!url) return '';

  // Keep local offline files untouched
  if (url.startsWith('file://')) {
    return url;
  }
  
  // If it's already a thumbnail URL, return as-is
  if (url.includes('thumbnail?id=')) {
    return url;
  }
  
  // Convert lh3.googleusercontent format to thumbnail
  let match = url.match(/lh3\.googleusercontent\.com\/d\/([^=?/]+)/);
  if (match) {
    return `https://drive.google.com/thumbnail?id=${match[1]}&sz=s1000`;
  }
  
  // Convert uc?export=view format to thumbnail  
  match = url.match(/[?&]id=([^&]+)/);
  if (match) {
    return `https://drive.google.com/thumbnail?id=${match[1]}&sz=s1000`;
  }
  
  // Convert drive.google.com/file/d/ format to thumbnail
  match = url.match(/drive\.google\.com\/file\/d\/([^/]+)/);
  if (match) {
    return `https://drive.google.com/thumbnail?id=${match[1]}&sz=s1000`;
  }
  
  return url;
};
