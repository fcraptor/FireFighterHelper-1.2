export type MyMaterialAttachmentType = 'image' | 'pdf';

export interface MyMaterialAttachment {
  type: MyMaterialAttachmentType;
  uri: string;
  fileName?: string;
  mimeType?: string;
}

export interface MyMaterialItem {
  id: string;
  title: string;
  content: string;
  attachment?: MyMaterialAttachment;
  createdAt: number;
  updatedAt: number;
}

export interface ExportedMaterialAttachment {
  type: MyMaterialAttachmentType;
  fileName?: string;
  mimeType?: string;
  dataBase64: string;
}

export interface ExportedMaterialItem {
  id: string;
  title: string;
  content: string;
  createdAt: number;
  updatedAt: number;
  attachment?: ExportedMaterialAttachment;
}

export interface MyMaterialsBackupPayload {
  format: 'firefighter-helper-materials';
  version: 1;
  exportedAt: string;
  scope: 'all' | 'single';
  items: ExportedMaterialItem[];
}

export const MY_MATERIALS_BACKUP_FORMAT = 'firefighter-helper-materials' as const;

export const createMyMaterialId = (): string => {
  const now = new Date();
  const stamp = now.toISOString().replace(/[-:.TZ]/g, '').slice(0, 14);
  const random = Math.random().toString(36).slice(2, 7).toUpperCase();
  return `MAT-${stamp}-${random}`;
};

export const sanitizeFileSlug = (value: string, fallback: string = 'material'): string => {
  const cleaned = value
    .trim()
    .toLowerCase()
    .replace(/ą/g, 'a')
    .replace(/ć/g, 'c')
    .replace(/ę/g, 'e')
    .replace(/ł/g, 'l')
    .replace(/ń/g, 'n')
    .replace(/ó/g, 'o')
    .replace(/ś/g, 's')
    .replace(/ź/g, 'z')
    .replace(/ż/g, 'z')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return cleaned || fallback;
};

export const getAttachmentExtension = (
  type: MyMaterialAttachmentType,
  fileName?: string,
  mimeType?: string,
): string => {
  if (type === 'pdf') return 'pdf';
  if (fileName) {
    const match = fileName.toLowerCase().match(/\.([a-z0-9]{2,5})$/);
    if (match && ['jpg', 'jpeg', 'png', 'webp', 'heic'].includes(match[1])) {
      return match[1] === 'jpeg' ? 'jpg' : match[1];
    }
  }
  if (mimeType?.toLowerCase().includes('png')) return 'png';
  if (mimeType?.toLowerCase().includes('webp')) return 'webp';
  return 'jpg';
};

export const parseMaterialsBackupPayload = (rawText: string): MyMaterialsBackupPayload | null => {
  if (!rawText || typeof rawText !== 'string') return null;
  try {
    const parsed = JSON.parse(rawText);
    if (!parsed || typeof parsed !== 'object') return null;
    if (parsed.format !== MY_MATERIALS_BACKUP_FORMAT) return null;
    if (!Array.isArray(parsed.items)) return null;

    const validItems: ExportedMaterialItem[] = [];
    for (const raw of parsed.items) {
      if (!raw || typeof raw !== 'object') continue;
      const title = typeof raw.title === 'string' ? raw.title.trim() : '';
      if (!title) continue;

      const id =
        typeof raw.id === 'string' && raw.id.trim().length > 0
          ? raw.id.trim()
          : createMyMaterialId();
      const content = typeof raw.content === 'string' ? raw.content : '';
      const createdAt =
        typeof raw.createdAt === 'number' && Number.isFinite(raw.createdAt)
          ? raw.createdAt
          : Date.now();
      const updatedAt =
        typeof raw.updatedAt === 'number' && Number.isFinite(raw.updatedAt)
          ? raw.updatedAt
          : createdAt;

      let attachment: ExportedMaterialAttachment | undefined;
      if (raw.attachment && typeof raw.attachment === 'object') {
        const attType = raw.attachment.type;
        const dataBase64 =
          typeof raw.attachment.dataBase64 === 'string' ? raw.attachment.dataBase64.trim() : '';
        if ((attType === 'image' || attType === 'pdf') && dataBase64.length > 0) {
          attachment = {
            type: attType,
            fileName:
              typeof raw.attachment.fileName === 'string' ? raw.attachment.fileName : undefined,
            mimeType:
              typeof raw.attachment.mimeType === 'string' ? raw.attachment.mimeType : undefined,
            dataBase64,
          };
        }
      }

      validItems.push({
        id,
        title,
        content,
        createdAt,
        updatedAt,
        ...(attachment ? { attachment } : {}),
      });
    }

    return {
      format: MY_MATERIALS_BACKUP_FORMAT,
      version: 1,
      exportedAt:
        typeof parsed.exportedAt === 'string' ? parsed.exportedAt : new Date().toISOString(),
      scope: parsed.scope === 'single' ? 'single' : 'all',
      items: validItems,
    };
  } catch {
    return null;
  }
};

export interface MergeImportedMaterialsResult {
  merged: MyMaterialItem[];
  addedItems: MyMaterialItem[];
  skippedDuplicates: number;
}

/**
 * Scala zaimportowane materiały z istniejącymi, pomijając duplikaty po polu `id`.
 * Zwraca posortowaną listę (najnowsze u góry).
 */
export const mergeImportedMaterials = (
  existing: MyMaterialItem[],
  incoming: MyMaterialItem[],
): MergeImportedMaterialsResult => {
  const existingIds = new Set(existing.map((item) => item.id));
  const addedItems: MyMaterialItem[] = [];
  let skippedDuplicates = 0;

  for (const item of incoming) {
    if (existingIds.has(item.id)) {
      skippedDuplicates += 1;
      continue;
    }
    existingIds.add(item.id);
    addedItems.push(item);
  }

  const merged = [...addedItems, ...existing].sort((a, b) => b.updatedAt - a.updatedAt);
  return { merged, addedItems, skippedDuplicates };
};
