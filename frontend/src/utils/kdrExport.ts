import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { KdrNote } from '../types/kdr';
import { photoUriToDataUrl } from './localPhotoStorage';

const esc = (value: unknown): string => String(value ?? '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#039;');

const row = (label: string, value: unknown) => {
  const text = value == null ? '' : String(value).trim();
  return text ? `<tr><th>${esc(label)}</th><td>${esc(text)}</td></tr>` : '';
};

const section = (title: string, rows: string) => rows
  ? `<section><h2>${esc(title)}</h2><table>${rows}</table></section>`
  : '';

export interface KdrExportMeta {
  kdrDisplayName?: string;
}

const formatDatePl = (date: Date): string =>
  `${String(date.getDate()).padStart(2, '0')}.${String(date.getMonth() + 1).padStart(2, '0')}.${date.getFullYear()}`;

const formatIncidentTypeForTitle = (incidentType: KdrNote['incidentType']): string => {
  if (incidentType === 'POŻAR') return 'Pożar';
  return incidentType;
};

export const buildKdrHtml = (note: KdrNote, meta?: KdrExportMeta): string => {
  const now = new Date();
  const date = now.toLocaleString('pl-PL', { dateStyle: 'full', timeStyle: 'short' });
  const incidentLabel = formatIncidentTypeForTitle(note.incidentType);
  const kdrName = (meta?.kdrDisplayName || '').trim();
  const actionDate = (note.dataZdarzenia || '').trim() || formatDatePl(now);
  const address = (note.adres || '').trim();

  const headerParts = [
    `Notatka z ${incidentLabel}`,
    kdrName ? `KDR ${kdrName}` : 'KDR',
    `z dnia ${actionDate}`,
  ];
  if (address) {
    headerParts.push(`z ${address}`);
  }
  const pdfTitle = headerParts.join(' ');

  const czasy = note.czasyZdarzenia || {};
  const cardTimes = [
    row('Wyjazd', czasy.wyjazd),
    row('Na miejscu', czasy.naMiejscu),
    row('Lokalizacja', czasy.lokalizacja),
    row('Zakończenie', czasy.zakonczenie),
    row('Baza', czasy.baza),
  ].join('');

  const card1 = row('Dane opisowe', note.opis);
  const card2 = [
    row('Rodzaj zdarzenia', note.incidentType), row('Adres', note.adres),
    row('Pogoda', note.pogoda), row('Obiekt', note.obiekt), row('Właściciel / użytkownik', note.wlasciciel),
    note.incidentType === 'POŻAR' ? row('Wielkość pożaru', note.wielkoscPozaru) : note.incidentType === 'MZ' ? row('Wielkość zagrożenia', note.wielkoscMz) : '',
    note.incidentType === 'POŻAR' ? row('Rodzaj obiektu', note.rodzajObiektuPozar) : note.incidentType === 'MZ' ? row('Podrodzaje MZ', (note.podrodzajeMz || []).join(', ')) : '',
    note.incidentType === 'POŻAR' ? row('Instalacje ochronne', (note.instalacjeOchronne || []).join(', ')) : note.incidentType === 'MZ' ? row('Nr ONZ substancji', note.nrOnz) : '',
  ].join('');

  const podmiotyVehicles = note.pozostalePodmioty || {};
  const podmiotyPersons = note.pozostalePodmiotyOsoby || {};
  const podmiotyKeys = Array.from(new Set([...Object.keys(podmiotyVehicles), ...Object.keys(podmiotyPersons)]));
  const podmioty = podmiotyKeys
    .map((label) => {
      const vRaw = String(podmiotyVehicles[label] ?? '').trim();
      const pRaw = String(podmiotyPersons[label] ?? '').trim();
      const hasV = Boolean(vRaw) && vRaw !== '0';
      const hasP = Boolean(pRaw) && pRaw !== '0';
      if (!hasV && !hasP) return '';
      const details: string[] = [];
      if (hasV) details.push(`${vRaw} poj.`);
      if (hasP) details.push(`${pRaw} os.`);
      return `${label}: ${details.join(', ')}`;
    })
    .filter(Boolean)
    .join('; ');
  const card3 = [
    row('Pozostałe podmioty', podmioty), row('Rodzaj prowadzonych działań', (note.prowadzonoDzialania || []).join(', ')),
    row('Działania z użyciem sprzętu', (note.uzytySprzet || []).join(', ')), row('Miejsce prowadzenia działań', (note.miejscaDzialan || []).join(', ')),
    row('Liczba podanych prądów', note.liczbaPradow), row('Zużycie wody (m³)', note.zuzycieWody),
    row('Środek pianotwórczy (l)', note.zuzyciePiany), row('Neutralizatory (l)', note.zuzycieNeutralizatorow),
    row('Sorbenty (kg)', note.zuzycieSorbentu), row('Źródła wody', (note.zrodlaWody || []).join(', ')),
  ].join('');

  const card4 = [
    row('Osoby objęte działaniami medycznymi', note.medyczneRazem), row('W tym przez strażaków (KPP)', note.medyczneKpp),
    row('Przekazano ZRM', note.medycznePrzekazanoZrm), row('Ewakuowano ze strefy zagrożenia', note.medyczneEwakuowano),
    row('Koordynacja medyczna', note.koordynatorMedyczny),
  ].join('');

  const dims = note.wymiaryObiektu;
  const formattedDims = dims && (dims.dl || dims.szer || dims.wys)
    ? [
        dims.dl ? `dł. ${dims.dl}` : '',
        dims.szer ? `szer. ${dims.szer}` : '',
        dims.wys ? `wys. ${dims.wys}` : '',
      ]
        .filter(Boolean)
        .join(' × ')
    : note.wielkoscObiektu;

  const card5 = [
    row('Powierzchnia zdarzenia (m² / ha)', note.wielkoscZdarzeniaPowierzchnia),
    row('Kubatura zdarzenia (m³)', note.wielkoscZdarzeniaKubatura),
    row('Wymiary obiektu (m)', formattedDims),
    row('Liczba kondygnacji', note.liczbaKondygnacji),
    row('Straty ogółem (tys. zł)', note.straty), row('Straty: budynki (tys. zł)', note.stratyBudynki),
    row('Uratowane mienie (tys. zł)', note.uratowaneMienie),
    note.przyczyna ? row('Przypuszczalna przyczyna', note.przyczyna) : '',
    row(note.przyczyna ? 'Opis przyczyny' : 'Przypuszczalna przyczyna zdarzenia', note.przyczynaOpis),
  ].join('');

  const photoList = Array.isArray(note.photos) ? note.photos : [];
  const photos = photoList.map((uri) => `<div class="photo"><img src="${esc(uri)}" /></div>`).join('');

  return `<!doctype html><html><head><meta charset="utf-8"><style>
    @page { size: A4; margin: 14mm; } body { font-family: Arial, sans-serif; color:#222; font-size:11px; }
    h1 { color:#b31b34; font-size:18px; line-height:1.3; margin:0 0 4px } .date { color:#666; margin-bottom:16px }
    section { break-inside:avoid; border:1px solid #ddd; border-radius:8px; padding:10px; margin-bottom:10px }
    h2 { font-size:14px; margin:0 0 8px; color:#333 } table { width:100%; border-collapse:collapse }
    th,td { text-align:left; vertical-align:top; border-top:1px solid #eee; padding:5px } th { width:42%; color:#555 }
    .photos { display:flex; flex-wrap:wrap } .photo { width:48%; margin:1%; break-inside:avoid } img { width:100%; height:180px; object-fit:contain }
  </style></head><body>
    <h1>${esc(pdfTitle)}</h1><div class="date">${esc(date)}</div>
    ${section('Czasy zdarzenia', cardTimes)}
    ${section('1. Dane opisowe i notatka głosowa', card1)}
    ${section('2. Lokalizacja, pogoda i rodzaj zdarzenia', card2)}
    ${section('3. Działania, pozostałe podmioty i sprzęt', card3)}
    ${section('4. Czynności medyczne', card4)}
    ${section('5. Wielkość, straty i przypuszczalna przyczyna', card5)}
    ${photoList.length ? `<section><h2>Zdjęcia z akcji</h2><div class="photos">${photos}</div></section>` : ''}
  </body></html>`;
};

export const exportKdrNote = async (note: KdrNote, meta?: KdrExportMeta): Promise<void> => {
  const embeddedPhotos = (
    await Promise.all((note.photos || []).map((photo) => photoUriToDataUrl(photo)))
  ).filter(Boolean);
  const html = buildKdrHtml({ ...note, photos: embeddedPhotos }, meta);
  const result = await Print.printToFileAsync({ html, base64: false });
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(result.uri, {
      mimeType: 'application/pdf',
      dialogTitle: 'Udostępnij Notatkę z akcji KDR',
      UTI: 'com.adobe.pdf',
    });
  }
};
