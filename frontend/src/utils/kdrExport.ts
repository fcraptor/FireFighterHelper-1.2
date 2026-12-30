import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { SWD_WYPADKI_ROWS } from '../data/kdrSwdData';
import { getNoteCommanders, KdrNote } from '../types/kdr';
import { photoUriToDataUrl } from './localPhotoStorage';

const esc = (value: unknown): string =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');

const row = (label: string, value: unknown) => {
  const text = value == null ? '' : String(value).trim();
  return text ? `<tr><th>${esc(label)}</th><td>${esc(text)}</td></tr>` : '';
};

const section = (title: string, rows: string) =>
  rows ? `<section><h2>${esc(title)}</h2><table>${rows}</table></section>` : '';

export interface KdrExportMeta {
  kdrDisplayName?: string;
}

const formatDatePl = (date: Date): string =>
  `${String(date.getDate()).padStart(2, '0')}.${String(date.getMonth() + 1).padStart(2, '0')}.${date.getFullYear()}`;

const formatIncidentTypeForTitle = (incidentType: KdrNote['incidentType']): string => {
  if (incidentType === 'POŻAR') return 'Pożar';
  return incidentType;
};

const formatUnitsSummary = (
  vehiclesMap?: Record<string, string>,
  personsMap?: Record<string, string>,
): string => {
  const vMap = vehiclesMap || {};
  const pMap = personsMap || {};
  const keys = Array.from(new Set([...Object.keys(vMap), ...Object.keys(pMap)]));
  return keys
    .map((label) => {
      const vRaw = String(vMap[label] ?? '').trim();
      const pRaw = String(pMap[label] ?? '').trim();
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

  const card33_1 = row('33.1. Dane opisowe i notatka głosowa', note.opis);

  const card4_7 = [
    row('4. Rodzaj zdarzenia', note.incidentType),
    note.incidentType === 'POŻAR'
      ? row('Wielkość pożaru', note.wielkoscPozaru)
      : note.incidentType === 'MZ'
        ? row('Wielkość zagrożenia', note.wielkoscMz)
        : '',
    note.incidentType === 'MZ' ? row('Podrodzaj MZ', (note.podrodzajeMz || []).join(', ')) : '',
    row('5. Adres', note.adres),
    row('6. Obiekt', note.obiekt),
    row('7. Właściciel lub użytkownik', note.wlasciciel),
  ].join('');

  const jopSummary = formatUnitsSummary(note.jopPojazdy, note.jopOsoby);
  const podmiotySummary = formatUnitsSummary(note.pozostalePodmioty, note.pozostalePodmiotyOsoby);

  const isAf = note.incidentType === 'AF';

  const card14_18 = [
    row('14. Jednostki ochr. ppoż.', jopSummary),
    row('14. Pozostałe podmioty', podmiotySummary),
    !isAf ? row('16. Rodzaj prowadzonych działań', (note.prowadzonoDzialania || []).join('; ')) : '',
    !isAf ? row('17. Działania ratownicze z użyciem sprzętu', (note.uzytySprzet || []).join('; ')) : '',
    !isAf ? row('18. Miejsce prowadzenia działań', (note.miejscaDzialan || []).join('; ')) : '',
  ].join('');

  const streamsParts = [
    note.pradyWody && note.pradyWody !== '0' ? `wody: ${note.pradyWody}` : '',
    note.pradyProszku && note.pradyProszku !== '0' ? `proszku: ${note.pradyProszku}` : '',
    note.pradyPiany && note.pradyPiany !== '0' ? `piany: ${note.pradyPiany}` : '',
  ].filter(Boolean);
  const streamsSummary =
    streamsParts.length > 0
      ? streamsParts.join(', ')
      : note.liczbaPradow && note.liczbaPradow !== '0'
        ? note.liczbaPradow
        : '';

  const waterSourcesSummary = (note.zrodlaWody || [])
    .map((src) => {
      const qty = String(note.zrodlaWodyIlosc?.[src] ?? '').trim();
      return qty ? `${src} (${qty} m³)` : src;
    })
    .join(', ');

  const card19_20 = [
    row('19. Podano prądów', streamsSummary),
    row('19. Zużyto wody (m³)', note.zuzycieWody),
    row('19. Zużyto środka pianotwórczego (dm³)', note.zuzyciePiany),
    row('19. Zużyto neutralizatorów (kg)', note.zuzycieNeutralizatorow),
    row('19. Zużyto sorbentów (kg)', note.zuzycieSorbentu),
    row('19. Korzystano z', waterSourcesSummary),
    row('20. Nr ONZ substancji', note.nrOnz),
  ].join('');

  const accidentsSummary = SWD_WYPADKI_ROWS.map(({ key, label }) => {
    const entry = note.wypadki?.[key];
    const dead = String(entry?.smiertelne ?? '').trim();
    const injured = String(entry?.ranni ?? '').trim();
    const hasDead = Boolean(dead) && dead !== '0';
    const hasInjured = Boolean(injured) && injured !== '0';
    if (!hasDead && !hasInjured) return '';
    const parts: string[] = [];
    if (hasDead) parts.push(`śmiertelne: ${dead}`);
    if (hasInjured) parts.push(`ranni: ${injured}`);
    return `${label} (${parts.join(', ')})`;
  })
    .filter(Boolean)
    .join('; ');

  const victimsSummary = (note.poszkodowani || [])
    .map((v, idx) => {
      const tag = v.id || `P${idx + 1}`;
      const details: string[] = [];
      if (v.wiek?.trim()) details.push(`wiek: ${v.wiek.trim()}`);
      if (v.plec) details.push(`płeć: ${v.plec}`);
      return details.length > 0 ? `${tag} (${details.join(', ')})` : tag;
    })
    .join('; ');

  const card22_24 = [
    row('22. Na terenie akcji', note.medyczneRazem),
    row('22. w tym przez strażaków', note.medyczneKpp),
    row('22. Przekazano jednostkom ochrony zdrowia', note.medycznePrzekazanoZrm),
    row('22. Ewakuowano ze strefy zagrożenia', note.medyczneEwakuowano),
    row('23. Wypadki z ludźmi', accidentsSummary),
    row('24. Poszkodowani (wiek, płeć)', victimsSummary),
  ].join('');

  const dims = note.wymiaryObiektu;
  const formattedDims =
    dims && (dims.dl || dims.szer || dims.wys)
      ? [
          dims.dl ? `dł. ${dims.dl}` : '',
          dims.szer ? `szer. ${dims.szer}` : '',
          dims.wys ? `wys. ${dims.wys}` : '',
        ]
          .filter(Boolean)
          .join(' × ')
      : note.wielkoscObiektu;

  const card25_30 = [
    row('25. Powierzchnia zdarzenia (m²)', note.wielkoscZdarzeniaPowierzchnia),
    row('25. Kubatura zdarzenia (m³)', note.wielkoscZdarzeniaKubatura),
    row('26. Wielkość obiektu (m)', formattedDims),
    row('27. Straty ogółem (tys. zł)', note.straty),
    row('27. W tym budynki (tys. zł)', note.stratyBudynki),
    row('28. Uratowane mienie (tys. zł)', note.uratowaneMienie),
    note.przyczyna ? row('29. Przypuszczalna przyczyna', note.przyczyna) : '',
    row('29. Przypuszczalna przyczyna zdarzenia', note.przyczynaOpis),
    row('30. Rodzaj budynku, obiektu', (note.rodzajBudynku || []).join(', ')),
  ].join('');

  const activeCommanders = getNoteCommanders(note).filter(
    (c) => Boolean(c.name.trim() || c.fromTime.trim()),
  );
  const kierowalSummary =
    activeCommanders.length <= 1
      ? [
          (activeCommanders[0]?.name || '').trim(),
          (activeCommanders[0]?.fromTime || '').trim()
            ? `od godz. ${activeCommanders[0].fromTime.trim()}`
            : '',
        ]
          .filter(Boolean)
          .join(' · ')
      : activeCommanders
          .map((c, idx) => {
            const parts = [
              c.name.trim(),
              c.fromTime.trim() ? `od godz. ${c.fromTime.trim()}` : '',
            ].filter(Boolean);
            return `${idx + 1}. ${parts.join(' · ')}`;
          })
          .join('\n');

  const obsadaParts = [
    note.obsada?.dowodca?.trim() ? `Dowódca: ${note.obsada.dowodca.trim()}` : '',
    note.obsada?.kierowca?.trim() ? `Kierowca: ${note.obsada.kierowca.trim()}` : '',
    note.obsada?.ratownicy?.trim() ? `Ratownicy: ${note.obsada.ratownicy.trim()}` : '',
  ].filter(Boolean);

  const card31_33 = [
    !isAf ? row('31. Kierował działaniami', kierowalSummary) : '',
    !isAf ? row('32. Koordynacja medycznych działań ratowniczych', note.koordynatorMedyczny) : '',
    row('33.2. Przybyli na miejsce zdarzenia', note.przybyliNaMiejsce),
    row('33.3. Uległo zniszczeniu lub spaleniu', note.ulegloZniszczeniu),
    row('33.4. Warunki atmosferyczne', note.pogoda),
    row('33.5. Przekazanie miejsca zdarzenia', note.przekazanieMiejsca),
    row('33.6. Obsada', obsadaParts.join(' | ')),
  ].join('');

  const photoList = Array.isArray(note.photos) ? note.photos : [];
  const photos = photoList.map((uri) => `<div class="photo"><img src="${esc(uri)}" /></div>`).join('');

  return `<!doctype html><html><head><meta charset="utf-8"><style>
    @page { size: A4; margin: 14mm; } body { font-family: Arial, sans-serif; color:#222; font-size:11px; }
    h1 { color:#b31b34; font-size:18px; line-height:1.3; margin:0 0 4px } .date { color:#666; margin-bottom:16px }
    section { break-inside:avoid; border:1px solid #ddd; border-radius:8px; padding:10px; margin-bottom:10px }
    h2 { font-size:13.5px; margin:0 0 8px; color:#333 } table { width:100%; border-collapse:collapse }
    th,td { text-align:left; vertical-align:top; border-top:1px solid #eee; padding:5px } th { width:42%; color:#555 } td { white-space:pre-line }
    .photos { display:flex; flex-wrap:wrap } .photo { width:48%; margin:1%; break-inside:avoid } img { width:100%; height:180px; object-fit:contain }
  </style></head><body>
    <h1>${esc(pdfTitle)}</h1><div class="date">${esc(date)}</div>
    ${section('Czasy zdarzenia', cardTimes)}
    ${section('33.1. Dane opisowe i notatka głosowa', card33_1)}
    ${section('4–7. Rodzaj zdarzenia, lokalizacja i obiekt', card4_7)}
    ${section('14–18. Siły i środki, działania, sprzęt i miejsce', card14_18)}
    ${section('19–20. Użyte środki, zaopatrzenie wodne i Nr ONZ', card19_20)}
    ${section('22–24. Medyczne działania ratownicze i poszkodowani', card22_24)}
    ${section('25–30. Wielkość, straty, przyczyna i rodzaj obiektu', card25_30)}
    ${section('31–33. Kierowanie, opis uzupełniający i obsada', card31_33)}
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
