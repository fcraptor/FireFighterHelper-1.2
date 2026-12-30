import AsyncStorage from '@react-native-async-storage/async-storage';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';
import { devError, devWarn } from '../utils/devLog';
import {
  createMyMaterialId,
  ExportedMaterialAttachment,
  ExportedMaterialItem,
  getAttachmentExtension,
  mergeImportedMaterials,
  MY_MATERIALS_BACKUP_FORMAT,
  MyMaterialAttachment,
  MyMaterialAttachmentType,
  MyMaterialItem,
  MyMaterialsBackupPayload,
  parseMaterialsBackupPayload,
  sanitizeFileSlug,
  sanitizeMaterialLinks,
} from '../utils/myMaterialsHelpers';

export const MY_MATERIALS_STORAGE_KEY = '@my-materials/items';
const MATERIALS_FOLDER_NAME = 'my_materials';

export type { MyMaterialAttachment, MyMaterialAttachmentType, MyMaterialItem };

let storageQueue: Promise<unknown> = Promise.resolve();

const enqueueStorage = <T>(task: () => Promise<T>): Promise<T> => {
  const next = storageQueue.then(task, task);
  storageQueue = next.then(
    () => undefined,
    () => undefined,
  );
  return next;
};

const getMaterialsFolderUri = (): string | null => {
  if (Platform.OS === 'web') return null;
  const baseDir = FileSystem.documentDirectory || FileSystem.cacheDirectory;
  if (!baseDir) return null;
  return `${baseDir}${MATERIALS_FOLDER_NAME}/`;
};

const ensureMaterialsFolder = async (): Promise<string | null> => {
  const folderUri = getMaterialsFolderUri();
  if (!folderUri) return null;
  const info = await FileSystem.getInfoAsync(folderUri);
  if (!info.exists) {
    await FileSystem.makeDirectoryAsync(folderUri, { intermediates: true });
  }
  return folderUri;
};

const stripDataUrlPrefix = (value: string): string => {
  const commaIdx = value.indexOf(',');
  if (value.startsWith('data:') && commaIdx >= 0) {
    return value.slice(commaIdx + 1);
  }
  return value;
};

const deleteManagedAttachmentFile = async (uri?: string): Promise<void> => {
  if (!uri || Platform.OS === 'web' || !uri.startsWith('file://')) return;
  const folderUri = getMaterialsFolderUri();
  if (!folderUri || !uri.startsWith(folderUri)) return;
  try {
    await FileSystem.deleteAsync(uri, { idempotent: true });
  } catch (err) {
    devWarn('[MyMaterials] Failed to delete managed attachment:', uri, err);
  }
};

/**
 * Kopiuje wybrany plik (zdjęcie lub PDF) z tymczasowego cache / galerii do trwałego katalogu
 * `documentDirectory/my_materials/`, dzięki czemu nie zniknie po czyszczeniu pamięci podręcznej.
 */
export const persistMaterialAttachment = async (
  materialId: string,
  input: {
    type: MyMaterialAttachmentType;
    uri?: string;
    base64?: string;
    fileName?: string;
    mimeType?: string;
  },
): Promise<MyMaterialAttachment> => {
  const folderUri = await ensureMaterialsFolder();
  const ext = getAttachmentExtension(input.type, input.fileName, input.mimeType);
  const defaultMime = input.type === 'pdf' ? 'application/pdf' : 'image/jpeg';
  const defaultName = input.fileName || `${materialId}.${ext}`;

  if (!folderUri) {
    if (input.base64) {
      const prefix = input.base64.startsWith('data:')
        ? input.base64
        : `data:${input.mimeType || defaultMime};base64,${input.base64}`;
      return {
        type: input.type,
        uri: prefix,
        fileName: defaultName,
        mimeType: input.mimeType || defaultMime,
      };
    }
    return {
      type: input.type,
      uri: input.uri || '',
      fileName: defaultName,
      mimeType: input.mimeType || defaultMime,
    };
  }

  // Jeśli plik jest już w naszym katalogu my_materials, nie kopiuj ponownie
  if (input.uri && input.uri.startsWith(folderUri)) {
    return {
      type: input.type,
      uri: input.uri,
      fileName: defaultName,
      mimeType: input.mimeType || defaultMime,
    };
  }

  const safeId = materialId.replace(/[^a-zA-Z0-9_-]/g, '_');
  const uniqueSuffix = Date.now().toString(36);
  const targetUri = `${folderUri}${safeId}_${uniqueSuffix}.${ext}`;

  if (input.uri && !input.uri.startsWith('data:')) {
    try {
      await FileSystem.copyAsync({ from: input.uri, to: targetUri });
      return {
        type: input.type,
        uri: targetUri,
        fileName: defaultName,
        mimeType: input.mimeType || defaultMime,
      };
    } catch (copyErr) {
      if (!input.base64) {
        devWarn('[MyMaterials] copyAsync failed, trying fallback:', copyErr);
        return {
          type: input.type,
          uri: input.uri,
          fileName: defaultName,
          mimeType: input.mimeType || defaultMime,
        };
      }
    }
  }

  const rawBase64 = input.base64
    ? stripDataUrlPrefix(input.base64)
    : input.uri && input.uri.startsWith('data:')
      ? stripDataUrlPrefix(input.uri)
      : '';

  if (rawBase64) {
    await FileSystem.writeAsStringAsync(targetUri, rawBase64, {
      encoding: FileSystem.EncodingType.Base64,
    });
    return {
      type: input.type,
      uri: targetUri,
      fileName: defaultName,
      mimeType: input.mimeType || defaultMime,
    };
  }

  return {
    type: input.type,
    uri: input.uri || '',
    fileName: defaultName,
    mimeType: input.mimeType || defaultMime,
  };
};

const loadItemsUnsafe = async (): Promise<MyMaterialItem[]> => {
  try {
    const raw = await AsyncStorage.getItem(MY_MATERIALS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return (parsed as MyMaterialItem[])
      .filter((item) => item && typeof item === 'object' && typeof item.id === 'string' && typeof item.title === 'string')
      .sort((a, b) => b.updatedAt - a.updatedAt);
  } catch (err) {
    devError('[MyMaterials] Failed to load items:', err);
    return [];
  }
};

export const loadMyMaterials = async (): Promise<MyMaterialItem[]> =>
  enqueueStorage(() => loadItemsUnsafe());

export const saveMyMaterial = async (input: {
  id?: string;
  title: string;
  content: string;
  links?: string[];
  attachment?: {
    type: MyMaterialAttachmentType;
    uri?: string;
    base64?: string;
    fileName?: string;
    mimeType?: string;
  } | null;
}): Promise<MyMaterialItem> => {
  const now = Date.now();
  const id = input.id?.trim() || createMyMaterialId();
  const cleanTitle = input.title.trim();
  const cleanContent = input.content.trim();
  const cleanLinks = sanitizeMaterialLinks(input.links);

  let persistedAttachment: MyMaterialAttachment | undefined;
  if (input.attachment && (input.attachment.uri || input.attachment.base64)) {
    persistedAttachment = await persistMaterialAttachment(id, input.attachment);
  }

  let obsoleteUriToDelete: string | undefined;

  const savedItem = await enqueueStorage(async () => {
    const items = await loadItemsUnsafe();
    const existingIdx = items.findIndex((item) => item.id === id);
    const existing = existingIdx >= 0 ? items[existingIdx] : null;

    if (existing?.attachment?.uri && existing.attachment.uri !== persistedAttachment?.uri) {
      obsoleteUriToDelete = existing.attachment.uri;
    }

    const nextItem: MyMaterialItem = {
      id,
      title: cleanTitle,
      content: cleanContent,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
      ...(cleanLinks.length > 0 ? { links: cleanLinks } : {}),
      ...(persistedAttachment ? { attachment: persistedAttachment } : {}),
    };

    if (existingIdx >= 0) {
      items[existingIdx] = nextItem;
    } else {
      items.unshift(nextItem);
    }

    const sorted = items.sort((a, b) => b.updatedAt - a.updatedAt);
    await AsyncStorage.setItem(MY_MATERIALS_STORAGE_KEY, JSON.stringify(sorted));
    return nextItem;
  });

  if (obsoleteUriToDelete) {
    await deleteManagedAttachmentFile(obsoleteUriToDelete);
  }

  return savedItem;
};

export const deleteMyMaterial = async (id: string): Promise<void> => {
  let uriToDelete: string | undefined;
  await enqueueStorage(async () => {
    const items = await loadItemsUnsafe();
    const target = items.find((item) => item.id === id);
    uriToDelete = target?.attachment?.uri;
    const filtered = items.filter((item) => item.id !== id);
    await AsyncStorage.setItem(MY_MATERIALS_STORAGE_KEY, JSON.stringify(filtered));
  });

  if (uriToDelete) {
    await deleteManagedAttachmentFile(uriToDelete);
  }
};

const readAttachmentAsBase64 = async (
  attachment: MyMaterialAttachment,
): Promise<ExportedMaterialAttachment | undefined> => {
  if (!attachment.uri) return undefined;

  if (attachment.uri.startsWith('data:')) {
    const raw = stripDataUrlPrefix(attachment.uri);
    if (!raw) return undefined;
    return {
      type: attachment.type,
      fileName: attachment.fileName,
      mimeType: attachment.mimeType,
      dataBase64: raw,
    };
  }

  if (Platform.OS === 'web') return undefined;

  try {
    const info = await FileSystem.getInfoAsync(attachment.uri);
    if (!info.exists) return undefined;
    const dataBase64 = await FileSystem.readAsStringAsync(attachment.uri, {
      encoding: FileSystem.EncodingType.Base64,
    });
    if (!dataBase64) return undefined;
    return {
      type: attachment.type,
      fileName: attachment.fileName,
      mimeType: attachment.mimeType,
      dataBase64,
    };
  } catch (err) {
    devWarn('[MyMaterials] Failed to encode attachment for export:', err);
    return undefined;
  }
};

const buildExportPayload = async (
  items: MyMaterialItem[],
  scope: 'all' | 'single',
): Promise<MyMaterialsBackupPayload> => {
  const exportedItems: ExportedMaterialItem[] = [];
  for (const item of items) {
    let exportedAttachment: ExportedMaterialAttachment | undefined;
    if (item.attachment) {
      exportedAttachment = await readAttachmentAsBase64(item.attachment);
    }
    const cleanLinks = sanitizeMaterialLinks(item.links);
    exportedItems.push({
      id: item.id,
      title: item.title,
      content: item.content,
      createdAt: item.createdAt,
      updatedAt: item.updatedAt,
      ...(cleanLinks.length > 0 ? { links: cleanLinks } : {}),
      ...(exportedAttachment ? { attachment: exportedAttachment } : {}),
    });
  }

  return {
    format: MY_MATERIALS_BACKUP_FORMAT,
    version: 1,
    exportedAt: new Date().toISOString(),
    scope,
    items: exportedItems,
  };
};

const sharePayloadAsJsonFile = async (
  payload: MyMaterialsBackupPayload,
  fileName: string,
  dialogTitle: string,
): Promise<void> => {
  const jsonContent = JSON.stringify(payload);

  if (Platform.OS === 'web') {
    const blob = new Blob([jsonContent], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    link.click();
    URL.revokeObjectURL(url);
    return;
  }

  const baseDir = FileSystem.cacheDirectory || FileSystem.documentDirectory;
  if (!baseDir) {
    throw new Error('Brak dostępu do pamięci urządzenia.');
  }

  const fileUri = `${baseDir}${fileName}`;
  await FileSystem.writeAsStringAsync(fileUri, jsonContent, {
    encoding: FileSystem.EncodingType.UTF8,
  });

  const canShare = await Sharing.isAvailableAsync();
  if (!canShare) {
    throw new Error('Udostępnianie plików nie jest dostępne na tym urządzeniu.');
  }

  await Sharing.shareAsync(fileUri, {
    mimeType: 'application/json',
    dialogTitle,
    UTI: 'public.json',
  });
};

export const exportAllMyMaterials = async (): Promise<number> => {
  const items = await loadMyMaterials();
  if (items.length === 0) return 0;

  const payload = await buildExportPayload(items, 'all');
  const dateTag = new Date().toISOString().slice(0, 10);
  await sharePayloadAsJsonFile(
    payload,
    `moje-materialy-${dateTag}.json`,
    'Eksportuj Moje materiały',
  );
  return items.length;
};

export const exportSelectedMyMaterials = async (ids: string[]): Promise<number> => {
  const idSet = new Set(ids);
  if (idSet.size === 0) return 0;

  const items = await loadMyMaterials();
  const selected = items.filter((item) => idSet.has(item.id));
  if (selected.length === 0) return 0;

  const isSingle = selected.length === 1;
  const payload = await buildExportPayload(selected, isSingle ? 'single' : 'all');
  const dateTag = new Date().toISOString().slice(0, 10);
  const fileName = isSingle
    ? `material-${sanitizeFileSlug(selected[0].title, 'material')}.json`
    : `moje-materialy-${dateTag}.json`;
  const dialogTitle = isSingle
    ? `Eksportuj: ${selected[0].title}`
    : `Eksportuj wybrane materiały (${selected.length})`;

  await sharePayloadAsJsonFile(payload, fileName, dialogTitle);
  return selected.length;
};

export const shareSingleMyMaterial = async (item: MyMaterialItem): Promise<void> => {
  const payload = await buildExportPayload([item], 'single');
  const slug = sanitizeFileSlug(item.title, 'material');
  await sharePayloadAsJsonFile(
    payload,
    `material-${slug}.json`,
    `Udostępnij: ${item.title}`,
  );
};

export interface ImportMyMaterialsResult {
  cancelled: boolean;
  importedCount: number;
  skippedDuplicates: number;
  error?: string;
}

export const importMyMaterialsFromPicker = async (): Promise<ImportMyMaterialsResult> => {
  const picked = await DocumentPicker.getDocumentAsync({
    type: ['application/json', 'text/plain', '*/*'],
    copyToCacheDirectory: true,
    multiple: false,
  });

  if (picked.canceled || !picked.assets?.length) {
    return { cancelled: true, importedCount: 0, skippedDuplicates: 0 };
  }

  const asset = picked.assets[0];
  let rawText = '';

  try {
    if (Platform.OS === 'web') {
      const response = await fetch(asset.uri);
      rawText = await response.text();
    } else {
      rawText = await FileSystem.readAsStringAsync(asset.uri, {
        encoding: FileSystem.EncodingType.UTF8,
      });
    }
  } catch (err) {
    devError('[MyMaterials] Failed to read picked import file:', err);
    return {
      cancelled: false,
      importedCount: 0,
      skippedDuplicates: 0,
      error: 'Nie udało się odczytać wybranego pliku.',
    };
  }

  const payload = parseMaterialsBackupPayload(rawText);
  if (!payload || payload.items.length === 0) {
    return {
      cancelled: false,
      importedCount: 0,
      skippedDuplicates: 0,
      error: 'Wybrany plik nie jest poprawną kopią modułu „Moje materiały”.',
    };
  }

  const existing = await loadMyMaterials();
  const existingIds = new Set(existing.map((item) => item.id));

  const readyToMerge: MyMaterialItem[] = [];
  for (const expItem of payload.items) {
    const cleanLinks = sanitizeMaterialLinks(expItem.links);

    // Nie zapisuj pliku na dysk, jeśli materiał o tym ID już istnieje (unikamy osieroconych plików)
    if (existingIds.has(expItem.id)) {
      readyToMerge.push({
        id: expItem.id,
        title: expItem.title,
        content: expItem.content,
        createdAt: expItem.createdAt,
        updatedAt: expItem.updatedAt,
        ...(cleanLinks.length > 0 ? { links: cleanLinks } : {}),
      });
      continue;
    }

    let persistedAttachment: MyMaterialAttachment | undefined;
    if (expItem.attachment?.dataBase64) {
      persistedAttachment = await persistMaterialAttachment(expItem.id, {
        type: expItem.attachment.type,
        base64: expItem.attachment.dataBase64,
        fileName: expItem.attachment.fileName,
        mimeType: expItem.attachment.mimeType,
      });
    }

    readyToMerge.push({
      id: expItem.id,
      title: expItem.title,
      content: expItem.content,
      createdAt: expItem.createdAt,
      updatedAt: expItem.updatedAt,
      ...(cleanLinks.length > 0 ? { links: cleanLinks } : {}),
      ...(persistedAttachment ? { attachment: persistedAttachment } : {}),
    });
  }

  const result = await enqueueStorage(async () => {
    const latestExisting = await loadItemsUnsafe();
    const mergedResult = mergeImportedMaterials(latestExisting, readyToMerge);
    await AsyncStorage.setItem(MY_MATERIALS_STORAGE_KEY, JSON.stringify(mergedResult.merged));
    return mergedResult;
  });

  return {
    cancelled: false,
    importedCount: result.addedItems.length,
    skippedDuplicates: result.skippedDuplicates,
  };
};
