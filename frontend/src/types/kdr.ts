import { SwdAccidentRowKey } from '../data/kdrSwdData';

export type IncidentType = 'POŻAR' | 'MZ' | 'AF';

export type ActionTimeKey = 'wyjazd' | 'naMiejscu' | 'lokalizacja' | 'zakonczenie' | 'baza';

export type KdrActionTimes = Partial<Record<ActionTimeKey, string>>;

export interface KdrObjectDimensions {
  dl?: string;
  szer?: string;
  wys?: string;
}

export interface KdrAccidentRow {
  smiertelne: string;
  ranni: string;
}

export type KdrAccidents = Record<SwdAccidentRowKey, KdrAccidentRow>;

export interface KdrVictimEntry {
  id: string;
  wiek: string;
  plec: '' | 'K' | 'M';
}

export interface KdrCrewInfo {
  dowodca: string;
  kierowca: string;
  ratownicy: string;
}

export interface KdrCommanderEntry {
  id: string;
  name: string;
  fromTime: string;
}

export const createEmptyCommanderEntry = (index: number = 1): KdrCommanderEntry => ({
  id: `KDR-${index}`,
  name: '',
  fromTime: '',
});

export const getNoteCommanders = (
  note: Pick<KdrNote, 'kierowalDzialaniami' | 'kierowalOdGodziny' | 'kierujacyDzialaniami'>,
): KdrCommanderEntry[] => {
  if (Array.isArray(note.kierujacyDzialaniami) && note.kierujacyDzialaniami.length > 0) {
    return note.kierujacyDzialaniami.map((entry, idx) => ({
      id: entry?.id || `KDR-${idx + 1}`,
      name: String(entry?.name ?? ''),
      fromTime: String(entry?.fromTime ?? ''),
    }));
  }
  return [
    {
      id: 'KDR-1',
      name: String(note.kierowalDzialaniami ?? ''),
      fromTime: String(note.kierowalOdGodziny ?? ''),
    },
  ];
};

export const createEmptyAccidents = (): KdrAccidents => ({
  ratownicy: { smiertelne: '', ranni: '' },
  strazacy: { smiertelne: '', ranni: '' },
  inneOsoby: { smiertelne: '', ranni: '' },
  dzieci: { smiertelne: '', ranni: '' },
});

export const createEmptyCrewInfo = (): KdrCrewInfo => ({
  dowodca: '',
  kierowca: '',
  ratownicy: '',
});

export interface KdrNote {
  incidentId?: string;
  incidentType: IncidentType;
  createdAt?: number;
  updatedAt?: number;
  syncStatus?: 'synced' | 'pending' | 'offline' | 'local_only';
  dataZdarzenia?: string;
  czasyZdarzenia?: KdrActionTimes;

  // Notatka głosowa (dyktowanie z parserem) i 33.1 Dane opisowe (szablony)
  notatkaGlosowa: string;
  opis: string;

  // 4. Rodzaj zdarzenia
  wielkoscPozaru: string;
  wielkoscMz: string;
  podrodzajeMz: string[];

  // 5-7. Adres, Obiekt, Właściciel
  adres: string;
  obiekt: string;
  wlasciciel: string;

  // 14. W działaniach udział brało
  jopPojazdy: Record<string, string>;
  jopOsoby: Record<string, string>;
  pozostalePodmioty: Record<string, string>;
  pozostalePodmiotyOsoby: Record<string, string>;

  // 16-18. Działania, sprzęt, miejsce prowadzenia działań
  prowadzonoDzialania: string[];
  uzytySprzet: string[];
  miejscaDzialan: string[];

  // 19. Użyte środki, zaopatrzenie wodne
  liczbaPradow: string;
  pradyWody: string;
  pradyProszku: string;
  pradyPiany: string;
  zuzycieWody: string;
  zuzyciePiany: string;
  zuzycieNeutralizatorow: string;
  zuzycieSorbentu: string;
  zrodlaWody: string[];
  zrodlaWodyIlosc: Record<string, string>;

  // 20. Nr ONZ substancji
  nrOnz: string;

  // 22. Medyczne działania ratownicze
  medyczneRazem: string;
  medyczneKpp: string;
  medycznePrzekazanoZrm: string;
  medyczneEwakuowano: string;

  // 23. Wypadki z ludźmi
  wypadki: KdrAccidents;

  // 24. Dane osób poszkodowanych (P1, P2... — wyłącznie wiek i płeć, bez danych osobowych)
  poszkodowani: KdrVictimEntry[];

  // 25-28. Wielkość zdarzenia, wielkość obiektu, straty, uratowane mienie
  wielkoscZdarzeniaPowierzchnia: string;
  wielkoscZdarzeniaKubatura: string;
  wielkoscObiektu: string;
  wymiaryObiektu?: KdrObjectDimensions;
  straty: string;
  stratyBudynki: string;
  uratowaneMienie: string;

  // 29. Przypuszczalna przyczyna zdarzenia
  przyczyna: string;
  przyczynaOpis: string;

  // 30. Dane o obiekcie (Rodzaj budynku, obiektu — 8 opcji SWD)
  rodzajBudynku: string[];

  // 31-32. Kierował działaniami, Koordynacja medyczna
  kierowalDzialaniami: string;
  kierowalOdGodziny: string;
  kierujacyDzialaniami?: KdrCommanderEntry[];
  koordynatorMedyczny: string;

  // 33.2-33.6 Pozostałe dane opisowe
  przybyliNaMiejsce: string;
  ulegloZniszczeniu: string;
  pogoda: string;
  przekazanieMiejsca: string;
  obsada: KdrCrewInfo;

  // Pola historyczne (zachowane dla wstecznej kompatybilności ze starymi notatkami)
  rodzajObiektuPozar: string;
  instalacjeOchronne: string[];
  liczbaKondygnacji: string;

  manuallyEdited: Record<string, boolean>;
  photos: string[];
}

export const DEFAULT_KDR_DZIALANIE = '10. Zabezpieczenie miejsca zdarzenia';

export const createEmptyKdrNote = (): KdrNote => ({
  incidentType: 'POŻAR',
  syncStatus: 'pending',
  dataZdarzenia: '',
  czasyZdarzenia: {},
  notatkaGlosowa: '',
  opis: '',
  adres: '',
  pogoda: '',
  obiekt: '',
  wlasciciel: '',
  wielkoscPozaru: '',
  rodzajObiektuPozar: '',
  instalacjeOchronne: [],
  wielkoscMz: '',
  podrodzajeMz: [],
  nrOnz: '',
  jopPojazdy: {},
  jopOsoby: {},
  pozostalePodmioty: {},
  pozostalePodmiotyOsoby: {},
  prowadzonoDzialania: [DEFAULT_KDR_DZIALANIE],
  uzytySprzet: [],
  miejscaDzialan: [],
  liczbaPradow: '',
  pradyWody: '',
  pradyProszku: '',
  pradyPiany: '',
  zuzycieWody: '',
  zuzyciePiany: '',
  zuzycieNeutralizatorow: '',
  zuzycieSorbentu: '',
  zrodlaWody: [],
  zrodlaWodyIlosc: {},
  medyczneRazem: '',
  medyczneKpp: '',
  medycznePrzekazanoZrm: '',
  medyczneEwakuowano: '',
  wypadki: createEmptyAccidents(),
  poszkodowani: [],
  koordynatorMedyczny: '',
  wielkoscZdarzeniaPowierzchnia: '',
  wielkoscZdarzeniaKubatura: '',
  wielkoscObiektu: '',
  wymiaryObiektu: {},
  liczbaKondygnacji: '',
  straty: '',
  stratyBudynki: '',
  uratowaneMienie: '',
  przyczyna: '',
  przyczynaOpis: '',
  rodzajBudynku: [],
  kierowalDzialaniami: '',
  kierowalOdGodziny: '',
  kierujacyDzialaniami: [createEmptyCommanderEntry(1)],
  przybyliNaMiejsce: '',
  ulegloZniszczeniu: '',
  przekazanieMiejsca: '',
  obsada: createEmptyCrewInfo(),
  manuallyEdited: {},
  photos: [],
});
