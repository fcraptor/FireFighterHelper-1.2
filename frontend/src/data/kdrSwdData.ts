// Oficjalne słowniki SWD-ST używane w Notatce KDR (zgodne ze strukturą Ewid - Edycja meldunku)

export const SWD_PODRODZAJE_MZ: readonly string[] = [
  'Silne wiatry',
  'Przybory wód',
  'Opady śniegu',
  'Opady deszczu',
  'Chemiczne',
  'Ekologiczne',
  'Radiologiczne',
  'Budowlane',
  'Infrastruktury komunalnej',
  'W transporcie drogowym',
  'W transporcie kolejowym',
  'W transporcie lotniczym',
  'Na obszarach wodnych',
  'Medyczne',
];

export const SWD_JOP_UNITS: readonly string[] = [
  'JRG',
  'OSP KSRG',
  'OSP Inne',
];

export const SWD_POZOSTALE_PODMIOTY: readonly string[] = [
  'Pog. ratunkowe',
  'Pog. energ.',
  'Pog. gazowe',
  'Służby leśne',
  'Wojsko',
  'Policja',
  'Straż Gminna (miejska)',
  'PIOŚ',
  'WOPR',
  'GOPR (TOPR)',
  'Inne podmioty',
];

export const SWD_DZIALANIA: readonly string[] = [
  '1. Podawanie środków gaśniczych w natarciu',
  '2. Podawanie środków gaśniczych w obronie',
  '3. Schładzanie obiektów, urządzeń',
  '4. Wykonanie dostępu do osób zagrożonych lub poszkodowanych',
  '5. Wykonanie dostępu do zwierząt',
  '6. Ewakuacja ludzi',
  '7. Ewakuacja zwierząt',
  '8. Ewakuacja mienia',
  '9. Transport poszkodowanych w strefie zagrożenia',
  '10. Zabezpieczenie miejsca zdarzenia',
  '11. Zabezpieczenie imprez masowych',
  '12. Rozcinanie, rozginanie konstrukcji, urządzeń, maszyn',
  '13. Prace rozbiórkowe konstrukcji budowlanych',
  '14. Podnoszenie elementów konstrukcji, maszyn, urządzeń',
  '15. Przemieszczanie elementów konstrukcji, urządzeń, maszyn',
  '16. Odgruzowywanie, odkopywanie',
  '17. Wykonywanie wykopów, podkopów, przebić',
  '18. Otwieranie pomieszczeń',
  '19. Oddymianie, przewietrzanie',
  '20. Ustalanie, rozpoznawanie substancji chemicznych i innych',
  '21. Określanie stref zagrożenia',
  '22. Neutralizacja, sorpcja substancji chemicznych i innych',
  '23. Uszczelnianie zbiorników, cystern, rurociągów',
  '24. Zbieranie, usuwanie, zmywanie substancji chemicznych i innych',
  '25. Ograniczanie rozlewów, wycieków',
  '26. Pompowanie substancji ropopochodnych, chemicznych i innych',
  '27. Wypompowanie wody i innych płynów z obiektów',
  '28. Wykonywanie pasów ochronnych, przecinek',
  '29. Wycinanie, usuwanie drzew, innych obiektów przyrody',
  '30. Przetłaczanie wody na duże odległości przy pożarach',
  '31. Dowożenie, dostarczanie wody przy pożarach',
  '32. Dostarczanie wody dla ludności lub dla podtrzymania procesów technologicznych',
  '33. Dostarczanie pomocy materialnej dla ludności (żywności, leków, odzieży)',
  '34. Przywracanie lub utrzymywanie drożności dróg oddechowych',
  '35. Wykonywanie zewnętrznego masażu serca',
  '36. Tamowanie krwotoków zewnętrznych i opatrywanie ran',
  '37. Tlenoterapia 100% tlenem lub sztuczne oddychanie',
  '38. Unieruchamianie złamań i podejrzeń złamań oraz zwichnięć',
  '39. Schładzanie oparzeń',
  '40. Zabezpieczenie przed utratą ciepła',
  '41. Prowadzenie wstępnego postępowania przeciwwstrząsowego',
  '42. Wsparcie psychiczne osób poszkodowanych lub zagrożonych',
  '43. Przemieszczanie agresywnie lub nietypowo zachowujących się owadów lub zwierząt',
  '44. Poszukiwanie osób zaginionych',
];

export const SWD_SPRZET: readonly string[] = [
  '1. Podręcznego sprzętu gaśniczego',
  '2. Podręcznego sprzętu burzącego',
  '3. Pomp szlamowych',
  '4. Pomp typowych, pożarniczych',
  '5. Pomp do innych mediów',
  '6. Separatorów olejowych',
  '7. Skimerów',
  '8. Zapór, tam',
  '9. Ubrań gazoszczelnych',
  '10. Ubrań ochronnych - chemicznych',
  '11. Ubrań ochronnych - żaroodpornych',
  '12. Urządzeń pomiarowych',
  '13. Aparatów ochrony dróg oddechowych',
  '14. Narzędzi hydraulicznych',
  '15. Narzędzi pneumatycznych',
  '16. Ratowniczego ludzi',
  '17. Drabin przenośnych',
  '18. Drabin mechanicznych i podnośników',
  '19. Mechanicznych pił do cięcia drewna',
  '20. Mechanicznych pił do cięcia betonu i stali',
  '21. Aparatów do cięcia płomieniem',
  '22. Agregatów prądotwórczych',
  '23. Oświetleniowego',
  '24. Do nurkowania',
  '25. Ratownictwa wysokościowego',
  '26. Zestawu opatrunkowego',
  '27. Przywracającego drożność dróg oddechowych',
  '28. Noszy, sprzętu unieruchamiającego',
  '29. Do tlenoterapii 100% tlenem',
  '30. Worka samorozprężalnego',
  '31. Respiratora',
];

export const SWD_MIEJSCA: readonly string[] = [
  '1. Wewnątrz obiektów w piwnicach',
  '2. Wewnątrz obiektów na parterze',
  '3. Wewnątrz obiektów na piętrach 1-3',
  '4. Wewnątrz obiektów na piętrach 4-7',
  '5. Wewnątrz obiektów na piętrach > 7',
  '6. Na dachach, poddaszach',
  '7. Wewnątrz szybów, kominów, wind',
  '8. Pod wodą / pod lodem',
  '9. Pod ziemią, wewnątrz studni, tuneli, jaskiń',
  '10. W wykopach, na osuwiskach, zawałach',
  '11. Na wysokości',
];

export const SWD_ZRODLA_WODY: readonly string[] = [
  'Hydr. zew.',
  'Zb. sztucznych',
  'Zb. naturalnych',
  'Rzek i cieków wodnych',
];

export const SWD_RODZAJ_BUDYNKU: readonly string[] = [
  'Wolnostojący',
  'Kompleks budynków, obiektów',
  'Jednokondygnacyjny',
  'Niski (N - do 12 m)',
  'Średniowysoki (SW - od 12 do 25 m)',
  'Wysoki (W - od 25 do 55 m)',
  'Wysokościowy (WW - pow. 55 m)',
  'Zabytek',
];

export const SWD_WYPADKI_ROWS = [
  { key: 'ratownicy', label: 'Ratownicy' },
  { key: 'strazacy', label: 'w tym strażacy' },
  { key: 'inneOsoby', label: 'Inne osoby' },
  { key: 'dzieci', label: 'w tym dzieci' },
] as const;

export type SwdAccidentRowKey = (typeof SWD_WYPADKI_ROWS)[number]['key'];

// Mapy migracji starych etykiet z poprzedniej wersji Notatki KDR -> aktualne etykiety SWD
export const LEGACY_PODRODZAJE_MZ_MAP: Record<string, string> = {
  'silne wiatry': 'Silne wiatry',
  'przybór wód': 'Przybory wód',
  'opady śniegu': 'Opady śniegu',
  'opady deszczu': 'Opady deszczu',
  'chemiczne': 'Chemiczne',
  'ekologiczne': 'Ekologiczne',
  'radiacyjne': 'Radiologiczne',
  'budowlane': 'Budowlane',
  'infrastruktury komunalnej': 'Infrastruktury komunalnej',
  'komunikacja drogowa': 'W transporcie drogowym',
  'komunikacja kolejowa': 'W transporcie kolejowym',
  'komunikacja lotnicza': 'W transporcie lotniczym',
  'obszary wodne': 'Na obszarach wodnych',
  'medyczne': 'Medyczne',
};

export const LEGACY_PODMIOTY_MAP: Record<string, string> = {
  'ZRM': 'Pog. ratunkowe',
  'Pogotowie Energetyczne': 'Pog. energ.',
  'Pogotowie Gazowe': 'Pog. gazowe',
  'Służby Leśne': 'Służby leśne',
  'Straż Gminna/Miejska': 'Straż Gminna (miejska)',
  'WIOŚ': 'PIOŚ',
  'Inne służby pomocnicze': 'Inne podmioty',
};

export const LEGACY_DZIALANIA_MAP: Record<string, string> = {
  'Podawanie środków gaśniczych w natarciu': '1. Podawanie środków gaśniczych w natarciu',
  'Podawanie środków gaśniczych w obronie': '2. Podawanie środków gaśniczych w obronie',
  'Wykonanie dostępu do osób': '4. Wykonanie dostępu do osób zagrożonych lub poszkodowanych',
  'Ewakuacja ludzi': '6. Ewakuacja ludzi',
  'Zabezpieczenie miejsca zdarzenia': '10. Zabezpieczenie miejsca zdarzenia',
  'Rozcinanie, rozginanie konstrukcji': '12. Rozcinanie, rozginanie konstrukcji, urządzeń, maszyn',
  'Prace rozbiórkowe': '13. Prace rozbiórkowe konstrukcji budowlanych',
  'Otwieranie pomieszczeń': '18. Otwieranie pomieszczeń',
  'Oddymianie, przewietrzanie': '19. Oddymianie, przewietrzanie',
  'Neutralizacja, sorpcja': '22. Neutralizacja, sorpcja substancji chemicznych i innych',
  'Wypompowywanie wody': '27. Wypompowanie wody i innych płynów z obiektów',
  'Wycinanie, usuwanie drzew': '29. Wycinanie, usuwanie drzew, innych obiektów przyrody',
  'KPP – RKO / masaż serca': '35. Wykonywanie zewnętrznego masażu serca',
  'KPP – tamowanie krwotoków / opatrunki': '36. Tamowanie krwotoków zewnętrznych i opatrywanie ran',
  'KPP – tlenoterapia': '37. Tlenoterapia 100% tlenem lub sztuczne oddychanie',
  'KPP – unieruchamianie złamań': '38. Unieruchamianie złamań i podejrzeń złamań oraz zwichnięć',
  'KPP – termoizolacja': '40. Zabezpieczenie przed utratą ciepła',
  'KPP – wsparcie psychiczne': '42. Wsparcie psychiczne osób poszkodowanych lub zagrożonych',
};

export const LEGACY_SPRZET_MAP: Record<string, string> = {
  'Podręczny sprzęt gaśniczy': '1. Podręcznego sprzętu gaśniczego',
  'Podręczny sprzęt burzący': '2. Podręcznego sprzętu burzącego',
  'Pompy szlamowe / pożarnicze': '3. Pomp szlamowych',
  'Urządzenia pomiarowe': '12. Urządzeń pomiarowych',
  'Aparaty ochrony układu oddechowego': '13. Aparatów ochrony dróg oddechowych',
  'Narzędzia hydrauliczne': '14. Narzędzi hydraulicznych',
  'Drabiny przenośne': '17. Drabin przenośnych',
  'Drabiny mechaniczne i podnośniki': '18. Drabin mechanicznych i podnośników',
  'Mechaniczne piły do drewna': '19. Mechanicznych pił do cięcia drewna',
  'Mechaniczne piły do betonu i stali': '20. Mechanicznych pił do cięcia betonu i stali',
  'Agregaty prądotwórcze': '22. Agregatów prądotwórczych',
  'Sprzęt oświetleniowy': '23. Oświetleniowego',
  'Zestaw opatrunkowy / sprzęt medyczny': '26. Zestawu opatrunkowego',
};

export const LEGACY_MIEJSCA_MAP: Record<string, string> = {
  'Wewnątrz obiektów w piwnicach': '1. Wewnątrz obiektów w piwnicach',
  'Wewnątrz obiektów na parterze': '2. Wewnątrz obiektów na parterze',
  'Wewnątrz obiektów na piętrach 1-3': '3. Wewnątrz obiektów na piętrach 1-3',
  'Wewnątrz obiektów na piętrach 4-7': '4. Wewnątrz obiektów na piętrach 4-7',
  'Wewnątrz obiektów na piętrach >7': '5. Wewnątrz obiektów na piętrach > 7',
  'Na dachach, poddaszach': '6. Na dachach, poddaszach',
  'Wewnątrz szybów, kominów, wind': '7. Wewnątrz szybów, kominów, wind',
  'Pod wodą / pod lodem': '8. Pod wodą / pod lodem',
  'Pod ziemią / studnie / tunele': '9. Pod ziemią, wewnątrz studni, tuneli, jaskiń',
  'W wykopach, na osuwiskach, zawałach': '10. W wykopach, na osuwiskach, zawałach',
  'Na wysokości': '11. Na wysokości',
};

export const LEGACY_ZRODLA_WODY_MAP: Record<string, string> = {
  'Hydranty zewnętrzne': 'Hydr. zew.',
  'Zbiorniki sztuczne': 'Zb. sztucznych',
  'Zbiorniki naturalne': 'Zb. naturalnych',
};

export function migrateStringList(items: string[], map: Record<string, string>): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of items) {
    const mapped = map[raw] ?? raw;
    if (!seen.has(mapped)) {
      seen.add(mapped);
      result.push(mapped);
    }
  }
  return result;
}

export function migrateRecordKeys(
  record: Record<string, string>,
  map: Record<string, string>,
): Record<string, string> {
  const next: Record<string, string> = {};
  for (const [k, v] of Object.entries(record)) {
    const mappedKey = map[k] ?? k;
    if (!(mappedKey in next) || (!next[mappedKey] && v)) {
      next[mappedKey] = v;
    }
  }
  return next;
}
