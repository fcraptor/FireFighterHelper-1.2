import * as FileSystem from 'expo-file-system/legacy';
import { Platform } from 'react-native';
import { devWarn } from './devLog';

export type LocalPhotoFolder = 'kdr_photos' | 'calendar_photos';

const getFolderUri = (folder: LocalPhotoFolder): string | null => {
  if (Platform.OS === 'web') return null;
  const baseDir = FileSystem.documentDirectory || FileSystem.cacheDirectory;
  if (!baseDir) return null;
  return `${baseDir}${folder}/`;
};

const ensureFolderExists = async (folderUri: string): Promise<void> => {
  const info = await FileSystem.getInfoAsync(folderUri);
  if (!info.exists) {
    await FileSystem.makeDirectoryAsync(folderUri, { intermediates: true });
  }
};

const stripDataUrlPrefix = (value: string): string => {
  const commaIdx = value.indexOf(',');
  if (value.startsWith('data:') && commaIdx >= 0) {
    return value.slice(commaIdx + 1);
  }
  return value;
};

export const isLocalFileUri = (value: string): boolean => value.startsWith('file://');

export const isDataUrl = (value: string): boolean => value.startsWith('data:');

export const isExternalUri = (value: string): boolean =>
  value.startsWith('http://') || value.startsWith('https://') || value.startsWith('content://');

/**
 * Zwraca gotowe URI do komponentów <Image> / <ZoomableImage>
 * (obsługuje lokalne file://, data: URL, http(s) oraz starszy format gołego base64).
 */
export const resolvePhotoDisplayUri = (photo?: string): string | undefined => {
  if (!photo) return undefined;
  if (isLocalFileUri(photo) || isDataUrl(photo) || isExternalUri(photo)) {
    return photo;
  }
  return `data:image/jpeg;base64,${photo}`;
};

/**
 * Zapisuje zdjęcie (ze ścieżki ImagePicker lub base64/dataURL) jako plik na dysku
 * i zwraca lekkie URI `file://...` do zapisania w AsyncStorage.
 * Na Web zwraca data URL lub oryginalne URI.
 */
export const savePhotoToDisk = async (
  folder: LocalPhotoFolder,
  fileName: string,
  input: { uri?: string; base64?: string },
): Promise<string> => {
  const folderUri = getFolderUri(folder);

  if (!folderUri) {
    if (input.base64) {
      return isDataUrl(input.base64) ? input.base64 : `data:image/jpeg;base64,${input.base64}`;
    }
    return input.uri || '';
  }

  await ensureFolderExists(folderUri);
  const safeName = fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
  const targetUri = `${folderUri}${safeName}`;

  if (input.uri && input.uri.startsWith(folderUri)) {
    return input.uri;
  }

  if (input.uri && !isDataUrl(input.uri)) {
    try {
      await FileSystem.copyAsync({ from: input.uri, to: targetUri });
      return targetUri;
    } catch (copyErr) {
      if (!input.base64) {
        devWarn(`[LocalPhotoStorage] copyAsync failed for ${input.uri}`, copyErr);
        return input.uri;
      }
    }
  }

  const rawBase64 = input.base64
    ? stripDataUrlPrefix(input.base64)
    : input.uri && isDataUrl(input.uri)
      ? stripDataUrlPrefix(input.uri)
      : '';

  if (rawBase64) {
    await FileSystem.writeAsStringAsync(targetUri, rawBase64, {
      encoding: FileSystem.EncodingType.Base64,
    });
    return targetUri;
  }

  return input.uri || '';
};

/**
 * Usuwa lokalny plik zdjęcia, jeśli należy do zarządzanego katalogu aplikacji.
 */
export const deleteLocalPhoto = async (photo?: string): Promise<void> => {
  if (!photo || Platform.OS === 'web' || !isLocalFileUri(photo)) return;
  const kdrDir = getFolderUri('kdr_photos');
  const calDir = getFolderUri('calendar_photos');
  const isManaged =
    (kdrDir && photo.startsWith(kdrDir)) || (calDir && photo.startsWith(calDir));
  if (!isManaged) return;

  try {
    await FileSystem.deleteAsync(photo, { idempotent: true });
  } catch (err) {
    devWarn('[LocalPhotoStorage] deleteLocalPhoto failed:', err);
  }
};

/**
 * Usuwa cały katalog lokalnych zdjęć danego modułu.
 */
export const deleteLocalPhotoFolder = async (folder: LocalPhotoFolder): Promise<void> => {
  const folderUri = getFolderUri(folder);
  if (!folderUri) return;
  try {
    await FileSystem.deleteAsync(folderUri, { idempotent: true });
  } catch (err) {
    devWarn(`[LocalPhotoStorage] deleteLocalPhotoFolder(${folder}) failed:`, err);
  }
};

/**
 * Konwertuje lokalny plik `file://` (lub goły base64) na pełny data URL
 * potrzebny np. przy eksporcie PDF (Android WebView nie ładuje lokalnych `file://`).
 */
export const photoUriToDataUrl = async (photo: string): Promise<string> => {
  if (!photo) return '';
  if (isDataUrl(photo) || photo.startsWith('http://') || photo.startsWith('https://')) {
    return photo;
  }
  if (isLocalFileUri(photo) && Platform.OS !== 'web') {
    try {
      const info = await FileSystem.getInfoAsync(photo);
      if (!info.exists) return '';
      const base64 = await FileSystem.readAsStringAsync(photo, {
        encoding: FileSystem.EncodingType.Base64,
      });
      return `data:image/jpeg;base64,${base64}`;
    } catch (err) {
      devWarn('[LocalPhotoStorage] photoUriToDataUrl failed:', err);
      return '';
    }
  }
  return `data:image/jpeg;base64,${photo}`;
};

/**
 * Konwertuje zapisane zdjęcie (lokalny plik lub data URL) na czysty string base64
 * do przenośnego pliku kopii zapasowej JSON.
 */
export const photoUriToRawBase64 = async (photo: string): Promise<string | null> => {
  if (!photo) return null;
  if (isDataUrl(photo)) {
    return stripDataUrlPrefix(photo);
  }
  if (isLocalFileUri(photo) && Platform.OS !== 'web') {
    try {
      const info = await FileSystem.getInfoAsync(photo);
      if (!info.exists) return null;
      return await FileSystem.readAsStringAsync(photo, {
        encoding: FileSystem.EncodingType.Base64,
      });
    } catch (err) {
      devWarn('[LocalPhotoStorage] photoUriToRawBase64 failed:', err);
      return null;
    }
  }
  if (isExternalUri(photo)) return null;
  return photo;
};
