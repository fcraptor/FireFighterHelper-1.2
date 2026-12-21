export type IncidentType = 'POŻAR' | 'MZ' | 'AF';

export type ActionTimeKey = 'wyjazd' | 'naMiejscu' | 'lokalizacja' | 'zakonczenie' | 'baza';

export type KdrActionTimes = Partial<Record<ActionTimeKey, string>>;

export interface KdrObjectDimensions {
  dl?: string;
  szer?: string;
  wys?: string;
}

export interface KdrNote {
  incidentId?: string;
  incidentType: IncidentType;
  createdAt?: number;
  updatedAt?: number;
  syncStatus?: 'synced' | 'pending' | 'offline';
  dataZdarzenia?: string;
  czasyZdarzenia?: KdrActionTimes;
  opis: string;
  adres: string;
  pogoda: string;
  obiekt: string;
  wlasciciel: string;
  wielkoscPozaru: string;
  rodzajObiektuPozar: string;
  instalacjeOchronne: string[];
  wielkoscMz: string;
  podrodzajeMz: string[];
  nrOnz: string;
  pozostalePodmioty: Record<string, string>;
  pozostalePodmiotyOsoby: Record<string, string>;
  prowadzonoDzialania: string[];
  uzytySprzet: string[];
  miejscaDzialan: string[];
  liczbaPradow: string;
  zuzycieWody: string;
  zuzyciePiany: string;
  zuzycieNeutralizatorow: string;
  zuzycieSorbentu: string;
  zrodlaWody: string[];
  medyczneRazem: string;
  medyczneKpp: string;
  medycznePrzekazanoZrm: string;
  medyczneEwakuowano: string;
  koordynatorMedyczny: string;
  wielkoscZdarzeniaPowierzchnia: string;
  wielkoscZdarzeniaKubatura: string;
  wielkoscObiektu: string;
  wymiaryObiektu?: KdrObjectDimensions;
  liczbaKondygnacji: string;
  straty: string;
  stratyBudynki: string;
  uratowaneMienie: string;
  przyczyna: string;
  przyczynaOpis: string;
  manuallyEdited: Record<string, boolean>;
  photos: string[];
}

export const createEmptyKdrNote = (): KdrNote => ({
  incidentType: 'POŻAR',
  syncStatus: 'pending',
  dataZdarzenia: '',
  czasyZdarzenia: {},
  opis: '', adres: '', pogoda: '', obiekt: '', wlasciciel: '',
  wielkoscPozaru: '', rodzajObiektuPozar: '', instalacjeOchronne: [],
  wielkoscMz: '', podrodzajeMz: [], nrOnz: '', pozostalePodmioty: {}, pozostalePodmiotyOsoby: {},
  prowadzonoDzialania: [], uzytySprzet: [], miejscaDzialan: [],
  liczbaPradow: '', zuzycieWody: '', zuzyciePiany: '',
  zuzycieNeutralizatorow: '', zuzycieSorbentu: '', zrodlaWody: [],
  medyczneRazem: '', medyczneKpp: '', medycznePrzekazanoZrm: '',
  medyczneEwakuowano: '', koordynatorMedyczny: '',
  wielkoscZdarzeniaPowierzchnia: '', wielkoscZdarzeniaKubatura: '',
  wielkoscObiektu: '', wymiaryObiektu: {}, liczbaKondygnacji: '', straty: '', stratyBudynki: '',
  uratowaneMienie: '', przyczyna: '', przyczynaOpis: '', manuallyEdited: {}, photos: [],
});
