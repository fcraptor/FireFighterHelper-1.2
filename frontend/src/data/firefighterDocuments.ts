import { KARTA_EWIDENCJI_WYJAZDOW_HTML } from './documents/kartaEwidencjiWyjazdowHtml';

export type FirefighterDocumentType = 'html' | 'pdf' | 'doc' | 'docx' | 'xls' | 'xlsx' | 'url';

export interface FirefighterDocumentItem {
  id: string;
  title: string;
  description: string;
  fileName: string;
  type: FirefighterDocumentType;
  /** Wbudowana treść HTML (działa 100% offline w podglądzie i przy pobieraniu). */
  htmlContent?: string;
  /** Lokalny zasób bundlowany w aplikacji (np. require('../../assets/documents/wzor.docx')). */
  assetModule?: number;
  /** Zdalny link do pliku (np. PDF / DOC / DOCX / XLS / strona WWW). */
  url?: string;
}

export const DOCUMENT_MIME_TYPES: Record<FirefighterDocumentType, string> = {
  html: 'text/html',
  pdf: 'application/pdf',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  url: 'text/plain',
};

export const DOCUMENT_IOS_UTI: Record<FirefighterDocumentType, string> = {
  html: 'public.html',
  pdf: 'com.adobe.pdf',
  doc: 'com.microsoft.word.doc',
  docx: 'org.openxmlformats.wordprocessingml.document',
  xls: 'com.microsoft.excel.xls',
  xlsx: 'org.openxmlformats.spreadsheetml.sheet',
  url: 'public.url',
};

export const FIREFIGHTER_DOCUMENTS: readonly FirefighterDocumentItem[] = [
  {
    id: 'karta-ewidencji-wyjazdow-05',
    title: 'Karta Ewidencji Wyjazdów 0,5%',
    description:
      'Otwórz w przeglądarce (działa na iPhone, Android i PC) lub pobierz plik HTML offline na urządzenie / komputer.',
    fileName: 'Karta_Ewidencji_Wyjazdow_0_5.html',
    type: 'html',
    url: 'https://karta-ewidencji.web.app',
    htmlContent: KARTA_EWIDENCJI_WYJAZDOW_HTML,
  },
];
