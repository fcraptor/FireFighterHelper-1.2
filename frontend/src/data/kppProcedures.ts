import { Ionicons } from '@expo/vector-icons';

export interface KppProcedureItem {
  key: string;
  title: string;
  icon: keyof typeof Ionicons.glyphMap;
  accent: string;
  steps: readonly string[];
  warning?: string;
  matchKeys: readonly string[];
}

/**
 * 11 kart postępowania KPP opracowanych na podstawie wytycznych
 * ERC 2025 (First Aid) oraz standardów KPP w KSRG (100% offline).
 */
export const KPP_OFFLINE_PROCEDURES: readonly KppProcedureItem[] = [
  {
    key: 'Krwotoki',
    title: 'Krwotoki',
    icon: 'water',
    accent: '#D32F2F',
    steps: [
      'Zastosuj natychmiastowy, silny bezpośredni ucisk na ranę (jałowy opatrunek / ręka w rękawiczce).',
      'Załóż ciasny opatrunek uciskowy (jeśli przesiąka — dołóż kolejną warstwę, nie zdejmuj pierwszej).',
      'Krwotok masywny kończyny (ucisk nie wystarcza): załóż opaskę uciskową (stazę) nad raną i zapisz godzinę.',
      'W miejscach niepodatnych na stazę (pachwina, pacha, szyja): upakuj ranę opatrunkiem hemostatycznym i mocno uciskaj.',
      'Chroń przed wychłodzeniem (folia NRC) i monitoruj oznaki wstrząsu (tlenoterapia KPP).',
    ],
    warning: 'Wg ERC nie polegaj na samym unoszeniu kończyny — priorytetem jest bezpośredni ucisk / staza.',
    matchKeys: ['krwotoki', 'krwotok'],
  },
  {
    key: 'Wstrząs',
    title: 'Wstrząs',
    icon: 'pulse',
    accent: '#C62828',
    steps: [
      'Natychmiast zatamuj masywne krwotoki zewnętrzne i wezwij ZRM.',
      'Ułóż poszkodowanego płasko na wznak (nogi unieś tylko przy braku urazu głowy, kręgosłupa, miednicy/brzucha i braku duszności).',
      'Zapewnij komfort termiczny (okryj kocem / folią NRC — zapobiegaj hipotermii).',
      'Podaj tlen 100% (15 l/min przez maskę z rezerwuarem — KPP), stale kontroluj ABC.',
    ],
    warning: 'Nic do picia ani jedzenia! Przy utracie przytomności i braku oddechu — natychmiast RKO.',
    matchKeys: ['wstrząs', 'wstrzas'],
  },
  {
    key: 'Zadławienie',
    title: 'Zadławienie',
    icon: 'alert-circle',
    accent: '#E65100',
    steps: [
      'Kaszel efektywny (może mówić/kaszleć): zachęcaj wyłącznie do dalszego silnego kaszlu.',
      'Kaszel nieefektywny / bezdech: pochyl poszkodowanego do przodu i wykonaj 5 energicznych uderzeń między łopatkami.',
      'Jeśli brak skutku: stań z tyłu, pięść nad pępkiem (poniżej mostka) i wykonaj 5 silnych uciśnięć nadbrzusza do wewnątrz i ku górze.',
      'Powtarzaj naprzemiennie 5 uderzeń / 5 uciśnięć aż do usunięcia ciała obcego.',
      'Utrata przytomności: bezpiecznie ułóż na podłożu, wezwij ZRM i natychmiast rozpocznij RKO (30:2).',
    ],
    warning: 'U niemowląt (<1 r.ż.) NIE uciskaj nadbrzusza — stosuj 5 uderzeń w plecy i 5 uciśnięć klatki piersiowej.',
    matchKeys: ['zadławienie', 'zadlawienie'],
  },
  {
    key: 'Ból w klatce piersiowej',
    title: 'Ból w klatce piersiowej',
    icon: 'heart',
    accent: '#AD1457',
    steps: [
      'Ułóż w wygodnej pozycji półsiedzącej, zakaz chodzenia i jakiegokolwiek wysiłku.',
      'Pilnie wezwij ZRM, zapewnij spokój, dostęp powietrza i komfort termiczny.',
      'Przygotuj AED w zasięgu ręki (ryzyko nagłego zatrzymania krążenia).',
      'Tlenoterapia tylko przy duszności lub SpO₂ < 94% (nie podawaj rutynowo przy prawidłowej saturacji).',
      'Pomóż zażyć własną nitroglicerynę zaleconą przez lekarza (jeśli chory ma ją przy sobie i brak przeciwwskazań).',
    ],
    warning: 'Wg ERC przy podejrzeniu zawału świadek może pomóc w samozażyciu 300 mg aspiryny (jeśli brak alergii/krwawień). W KPP ratownik sam nie podaje leków.',
    matchKeys: ['ból w klatce piersiowej', 'bol w klatce piersiowej'],
  },
  {
    key: 'Omdlenie',
    title: 'Omdlenie',
    icon: 'body',
    accent: '#1565C0',
    steps: [
      'Ułóż poszkodowanego płasko na wznak (przy braku urazów możesz lekko unieść nogi).',
      'Rozluźnij ciasną odzież wokół szyi i klatki piersiowej, zapewnij dopływ świeżego powietrza.',
      'Oceń przytomność i oddech: jeśli nieprzytomny, ale oddycha prawidłowo — ułóż w pozycji bocznej bezpiecznej i wezwij ZRM.',
      'Po odzyskaniu przytomności nie podnoś gwałtownie (odczekaj kilka minut w pozycji leżącej/siedzącej).',
    ],
    warning: 'Omdlenie wysiłkowe, nawracające lub z bólem w klatce wymaga pilnej diagnostyki lekarskiej (EKG).',
    matchKeys: ['omdlenie'],
  },
  {
    key: 'Oparzenia termiczne',
    title: 'Oparzenia termiczne',
    icon: 'flame',
    accent: '#E65100',
    steps: [
      'Przerwij działanie ciepła, zdejmij biżuterię, zegarki i luźną odzież (NIE odrywaj przyklejonego materiału!).',
      'Chłódź oparzone miejsce bieżącą, chłodną wodą przez minimum 20 minut (skuteczne nawet do 3 h od urazu).',
      'Po schłodzeniu zabezpiecz opatrunkiem hydrożelowym lub jałowym nieprzywierającym.',
      'Ogrzewaj nieoparzone części ciała (ryzyko hipotermii, szczególnie u dzieci i przy rozległych oparzeniach).',
    ],
    warning: 'NIE używaj lodu, lodowatej wody, maści, tłuszczów ani domowych środków — pogłębiają uszkodzenie!',
    matchKeys: ['oparzenia termiczne', 'oparzenie termiczne'],
  },
  {
    key: 'Oparzenia chemiczne',
    title: 'Oparzenia chemiczne',
    icon: 'flask',
    accent: '#6A1B9A',
    steps: [
      'Zabezpiecz siebie (rękawice ochronne / ŚOI), ostrożnie zdejmij skażoną odzież.',
      'Substancje SUCHE (proszek/wapno): najpierw dokładnie strzepnij lub zetrzyj na sucho przed użyciem wody!',
      'Substancje PŁYNNE (i po usunięciu suchych): obficie spłukuj bieżącą wodą przez minimum 20 minut (lub do ustania bólu).',
      'Kieruj strumień wody tak, aby nie spływał na zdrową skórę i oczy; po spłukaniu załóż jałowy opatrunek.',
    ],
    warning: 'Przy skażeniu oka płucz obficie od kąta wewnętrznego na zewnątrz min. 20 min i pilnie wezwij ZRM.',
    matchKeys: ['oparzenia chemiczne', 'oparzenie chemiczne'],
  },
  {
    key: 'Zatrucie substancją żrącą',
    title: 'Zatrucie substancją żrącą',
    icon: 'skull',
    accent: '#B71C1C',
    steps: [
      'Zadbaj o własne bezpieczeństwo (ŚOI) i natychmiast wezwij ZRM — podaj nazwę połkniętej substancji.',
      'Zabezpiecz opakowanie / etykietę (karta charakterystyki) do przekazania zespołowi medycznemu.',
      'Ułóż przytomnego w wygodnej pozycji (najczęściej półsiedzącej), kontroluj drożność dróg oddechowych i oddech.',
      'W razie RKO używaj wyłącznie przyrządów barierowych (worek samorozprężalny / maska) — ryzyko oparzenia ratownika.',
    ],
    warning: 'NIE WYWOŁUJ WYMIOTÓW i NIE POJ DUŻĄ ILOŚCIĄ WODY (ryzyko wtórnego oparzenia przełyku, zachłyśnięcia i reakcji cieplnej) — płyny tylko na wyraźne polecenie toksykologa/ZRM!',
    matchKeys: ['zatrucie substancją żrącą', 'zatrucie substancja zraca'],
  },
  {
    key: 'Porażenie prądem elektrycznym',
    title: 'Porażenie prądem elektrycznym',
    icon: 'flash',
    accent: '#F57C00',
    steps: [
      'NAJPIERW BEZPIECZEŃSTWO: wyłącz źródło prądu (nie dotykaj poszkodowanego pod napięciem; przy wysokim napięciu zachowaj bezpieczny dystans i wezwij energetykę!).',
      'Oceń ABC: przy braku prawidłowego oddechu natychmiast rozpocznij RKO i użyj AED.',
      'Szukaj oparzeń w miejscu wejścia i wyjścia prądu — schłódź i zabezpiecz opatrunkiem hydrożelowym lub jałowym.',
      'Chroń przed wstrząsem i wychłodzeniem, stale monitoruj funkcje życiowe.',
    ],
    warning: 'KAŻDA osoba porażona prądem wymaga oceny lekarskiej / EKG — zaburzenia rytmu serca mogą wystąpić z opóźnieniem!',
    matchKeys: ['porażenie prądem elektrycznym', 'porazenie pradem elektrycznym'],
  },
  {
    key: 'Udar Cieplny',
    title: 'Udar cieplny',
    icon: 'thermometer',
    accent: '#D84315',
    steps: [
      'Stan zagrożenia życia (wysoka gorączka + splątanie/utrata przytomności) — pilnie wezwij ZRM!',
      'Natychmiast przenieś w chłodne, zacienione miejsce i zdejmij zbędną odzież.',
      'Rozpocznij AGRESYWNE CHŁODZENIE całego ciała: zanurzenie w chłodnej wodzie (jeśli możliwe) lub ciągłe oblewanie wodą + intensywne wachlowanie/wentylacja.',
      'Przyłóż zimne okłady w pachwiny, pachy i na szyję; stale kontroluj świadomość i oddech.',
    ],
    warning: 'NIE podawaj płynów osobie z zaburzeniami świadomości lub wymiotującej (ryzyko zachłyśnięcia). Sam okład na czoło nie wystarcza!',
    matchKeys: ['udar cieplny'],
  },
  {
    key: 'Uszkodzenia kości',
    title: 'Uszkodzenia kości',
    icon: 'bandage',
    accent: '#00695C',
    steps: [
      'Najpierw wyklucz zagrożenia życia (ABCDE / masywne krwotoki).',
      'Zakaz poruszania uszkodzoną kończyną i zakaz nastawiania złamania — stabilizuj w pozycji zastanej.',
      'Złamanie kości długiej: unieruchom dwa sąsiednie stawy (szyna Kramera, szyna podciśnieniowa, chusta trójkątna). Uraz stawu: unieruchom dwie sąsiednie kości.',
      'Przy złamaniu otwartym: zatamuj krwawienie i osłoń ranę jałowym opatrunkiem (nie wciskaj odłamów kostnych!).',
    ],
    warning: 'Zawsze skontroluj tętno, czucie i ciepłotę palców PRZED oraz PO założeniu unieruchomienia!',
    matchKeys: ['uszkodzenia kości', 'uszkodzenia kosci', 'złamania', 'zlamania'],
  },
];

export function isOfflineKppKey(rawKey: string, rawTitle: string): boolean {
  const keyNorm = rawKey.trim().toLowerCase();
  const titleNorm = rawTitle.trim().toLowerCase();
  return KPP_OFFLINE_PROCEDURES.some((item) =>
    item.matchKeys.some((m) => m === keyNorm || m === titleNorm),
  );
}

export function findOfflineKppProcedure(tabKey: string): KppProcedureItem | undefined {
  const norm = tabKey.trim().toLowerCase();
  return KPP_OFFLINE_PROCEDURES.find(
    (item) => item.key.toLowerCase() === norm || item.matchKeys.includes(norm),
  );
}
