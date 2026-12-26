export type AcetyleneLocation = 'inside' | 'outside';
export type AcetyleneThermalState = 'exposed' | 'not_exposed';
export type AcetyleneTightness = 'tight' | 'leaking';
export type AcetyleneCardId = 'Z1' | 'Z2' | 'Z3' | 'Z4';

export interface AcetyleneProcedureStep {
  code: string;
  text: string;
  notes?: string[];
}

export interface AcetyleneProcedureSection {
  title: string;
  steps: AcetyleneProcedureStep[];
}

export interface AcetyleneHandoverPoint {
  title: string;
  details: string;
  warning?: string;
}

export interface AcetyleneCardSpec {
  id: AcetyleneCardId;
  subtitle: string;
  severity: 'critical' | 'high' | 'medium' | 'low';
  recommendedRadiusMeters: number | null;
  sections: AcetyleneProcedureSection[];
  handover: AcetyleneHandoverPoint[];
}

export interface AcetyleneSupplierContact {
  name: string;
  address: string;
  phones: string[];
  emergencyPhone?: string;
  emergencyNote?: string;
}

/**
 * Zwraca właściwą kartę działań ratowniczych (Z1, Z2, Z3 lub Z4)
 * zgodnie z tabelą rozpoznania KG PSP (SZP nr 1, str. 2).
 */
export function resolveAcetyleneCard(
  location: AcetyleneLocation,
  thermalState: AcetyleneThermalState,
  tightness: AcetyleneTightness,
): AcetyleneCardId {
  if (thermalState === 'exposed') {
    return 'Z1';
  }
  if (tightness === 'tight') {
    return 'Z4';
  }
  return location === 'inside' ? 'Z2' : 'Z3';
}

export const ACETYLENE_RECON_STEPS: readonly AcetyleneProcedureStep[] = [
  {
    code: '1.1.',
    text: 'Pozyskaj od personelu, uczestników i świadków zdarzenia jak największą ilość informacji na temat okoliczności zdarzenia.',
  },
  {
    code: '1.2.',
    text: 'Nie zbliżaj się do butli i jej nie przemieszczaj.',
  },
  {
    code: '1.3.',
    text: 'Określ stan butli na podstawie oznak zewnętrznych (wyglądu) oraz otoczenia — możesz użyć lornetki, aparatu fotograficznego lub kamery z zoomem. Okopcenie, złuszczenie farby, przebarwienia, nadpalone naklejki, spalone opony wózka, uszkodzone termicznie przewody lub optyczne zawirowanie powietrza świadczą, że w butli mógł rozpocząć się proces rozkładu acetylenu lub była poddana działaniu ciepła, ognia bądź wielokrotnym uderzeniom. Zwróć uwagę na płomień i dźwięk gazu (intensywny płomień = zwiększone ciśnienie; żółty lub kopcący = zmniejszone ciśnienie; sadza lub ciemny dym nierównomiernym strumieniem = rozkład acetylenu).',
  },
  {
    code: '1.4.',
    text: 'Gdy nie jesteś pewien stanu butli, podaj jak najszybciej rozproszony prąd wody na całą jej powierzchnię i obserwuj parowanie. Parowanie wody znad płaszcza świadczy o procesie rozkładu lub nagrzaniu — kontynuuj chłodzenie. Dodatkowo zastosuj kamerę termowizyjną lub pirometr.',
  },
  {
    code: '1.5.',
    text: 'Określ czy butla jest szczelna (ocena wizualna na odległość, informacje od personelu i świadków).',
  },
  {
    code: '1.6.',
    text: 'W sytuacji braku pewnej informacji o stanie butli zastosuj maksymalne środki ochrony, przyjmując najbardziej niebezpieczny przypadek i realizuj działania według karty Z1.',
  },
  {
    code: '1.7.',
    text: 'Określ scenariusz zdarzenia poniżej i postępuj zgodnie z wyznaczoną kartą (Z1, Z2, Z3 lub Z4).',
  },
];

export const ACETYLENE_CARDS: Record<AcetyleneCardId, AcetyleneCardSpec> = {
  Z1: {
    id: 'Z1',
    subtitle: 'Butle poddane działaniu ognia/ciepła lub wielokrotnym uderzeniom — szczelne lub nieszczelne',
    severity: 'critical',
    recommendedRadiusMeters: 200,
    sections: [
      {
        title: '2. Wyznacz strefę zagrożenia i ewakuuj z niej ludzi',
        steps: [
          {
            code: '2.1.',
            text: 'Wyznacz strefę zagrożenia (minimalny zalecany promień strefy – 200 m). Wielkość strefy można zmniejszyć przy występowaniu naturalnych lub sztucznych przeszkód/osłon (obiekty budowlane, infrastruktura, maszyny, topografia terenu). Przy lokalizacji wewnątrz pomieszczenia/obiektu o „solidnej” konstrukcji granice strefy mogą stanowić ściany tego pomieszczenia/obiektu.',
          },
          {
            code: '2.2.',
            text: 'Ostrzeż ratowników o występującym zagrożeniu.',
          },
          {
            code: '2.3.',
            text: 'Przeprowadź ewakuację osób ze strefy zagrożenia.',
          },
          {
            code: '2.4.',
            text: 'Nie zbliżaj się do butli i jej nie przemieszczaj.',
          },
        ],
      },
      {
        title: '3. Kontynuuj 24-godzinny proces chłodzenia butli',
        steps: [
          {
            code: '3.1.',
            text: 'Ogranicz liczbę ratowników w strefie zagrożenia do niezbędnego minimum.',
          },
          {
            code: '3.2.',
            text: 'W obszarze o promieniu 30 metrów wokół butli stosuj sprzęt ochrony dróg oddechowych oraz ochronę oczu przed błyskiem (przyłbice lub okulary metalizowane, jeśli posiadasz).',
          },
          {
            code: '3.3.',
            text: 'Realizuj chłodzenie butli prądami wody (zalecane prądy rozproszone), wykorzystując wszystkie dostępne zasłony naturalne lub sztuczne dla maksymalnego bezpieczeństwa ratowników.',
          },
          {
            code: '3.4.',
            text: 'Chłodzenie prądami wody prowadź przez co najmniej 1 godzinę (cała powierzchnia butli powinna pozostawać mokra). Jeśli woda dociera do mniej niż ok. 50% powierzchni butli, prowadź chłodzenie przez co najmniej 3 godziny.',
          },
          {
            code: '3.5.',
            text: 'Chłodzenie prądami wody realizuj ze stanowisk bezobsługowych (działka lub doraźnie ustabilizowane prądownice).',
          },
          {
            code: '3.6.',
            text: 'Gdy butla jest nieszczelna i uwalniany acetylen spala się, chłodź do momentu jej opróżnienia tak, aby nie ugasić płomienia (szczególnie wewnątrz obiektu). Ugaszenie dopuszcza się tylko wtedy, gdy płomień ogrzewa własny płaszcz butli, inne butle lub materiały niebezpieczne.',
          },
          {
            code: '3.7.',
            text: 'Gdy butla jest nieszczelna i uwalniany acetylen nie spala się, monitoruj stężenie gazu w powietrzu i wyeliminuj potencjalne źródła zapłonu.',
          },
          {
            code: '3.8.',
            text: 'Jeżeli nie występuje zagrożenie życia ludzkiego, a sytuacja uniemożliwia zastosowanie stanowisk bezobsługowych i brak jest osłon — nie narażaj życia i zdrowia ratowników; rozważ pozostawienie butli bez podejmowania działań chłodzących.',
          },
        ],
      },
      {
        title: '4. Przeprowadź test zwilżania',
        steps: [
          {
            code: '4.1.',
            text: 'Przerwij realizowane chłodzenie butli (po upływie czasu z pkt 3.4).',
          },
          {
            code: '4.2.',
            text: 'Obserwuj, czy nad butlą unosi się para wodna (wykorzystaj lornetkę, kamerę termowizyjną, sprzęt oświetleniowy).',
            notes: [
              'Jeżeli para wodna unosi się nad powierzchnią butli → kontynuuj chłodzenie przez kolejną 1 godzinę i powtórz test od pkt 4.1.',
            ],
          },
          {
            code: '4.3.',
            text: 'Gdy para wodna nie unosi się, obserwuj czy powierzchnia butli szybko wysycha w założonym czasie (np. do 10 min).',
            notes: [
              'Jeżeli powierzchnia wysycha w założonym czasie → kontynuuj chłodzenie przez kolejną 1 godzinę i powtórz test od pkt 4.1.',
            ],
          },
          {
            code: '4.4.',
            text: 'Gdy powierzchnia butli nie wysycha, sprawdź organoleptycznie, czy cała powierzchnia butli pozostaje zimna.',
            notes: [
              'Jeżeli występują miejsca ciepłe → kontynuuj chłodzenie przez co najmniej 1 godzinę i powtórz test od pkt 4.1.',
            ],
          },
          {
            code: '4.5.',
            text: 'Gdy cała powierzchnia butli pozostaje zimna, sprawdź jej szczelność (ocena z bliska: dźwięk gazu, bąbelki, uszkodzenia; eksplozymetr lub płyn do sprawdzania szczelności).',
            notes: [
              'Butla zimna i szczelna → dopuszcza się przeniesienie do zbiornika z wodą w celu kontynuacji 24-godzinnego chłodzenia (jak najkrótsza droga przeniesienia).',
              'Butla nieszczelna → zaleca się kontynuowanie 24-godzinnego chłodzenia prądami wody; przeniesienie do zbiornika dopuszczalne tylko, gdy ryzyko pożarowo-wybuchowe uwalnianego gazu jest nieznaczne.',
            ],
          },
        ],
      },
    ],
    handover: [
      {
        title: '1. Po zakończeniu 24-godzinnego chłodzenia wodą',
        details:
          'Przekaż miejsce zdarzenia właścicielowi/użytkownikowi sporządzając dokument przekazania. Powiadom właściwy Urząd Dozoru Technicznego (UDT), Transportowy Dozór Techniczny (TDT) lub Wojskowy Dozór Techniczny (WDT). W dokumencie wpisz czas rozpoczęcia i zakończenia chłodzenia, informację o powiadomieniu właściciela oraz UDT/TDT/WDT i zakaz użytkowania butli do czasu dopuszczenia przez dozór techniczny.',
        warning:
          'Jeśli użytkownik dzierżawi butlę, powiadom także jej właściciela (producenta/dystrybutora — dane są na naklejce lub wybite na górnej części płaszcza).',
      },
      {
        title: '2. Przed ukończeniem 24-godzinnego chłodzenia (butla w zbiorniku z wodą)',
        details:
          'Po przeprowadzeniu działań z karty Z1 i zanurzeniu butli w zbiorniku z wodą możesz przekazać miejsce zdarzenia właścicielowi/użytkownikowi. W dokumencie przekazania podaj czas rozpoczęcia chłodzenia, wymagany czas jego kontynuacji oraz wszystkie informacje z pkt 1.',
      },
    ],
  },

  Z2: {
    id: 'Z2',
    subtitle: 'Butle niepoddane działaniu ognia/ciepła lub wielokrotnym uderzeniom — nieszczelne, wewnątrz obiektu',
    severity: 'high',
    recommendedRadiusMeters: 200,
    sections: [
      {
        title: '2. Wyznacz strefę zagrożenia i ewakuuj z niej ludzi',
        steps: [
          {
            code: '2.1.',
            text: 'Granice strefy zagrożenia mogą stanowić ściany zewnętrzne obiektu lub pomieszczenia. Rozważ zwiększenie strefy z uwagi na okoliczności (ryzyko odłamków wtórnych, obecność mieszaniny palnej poza obiektem potwierdzona miernikami).',
          },
          {
            code: '2.2.',
            text: 'Przeprowadź ewakuację osób ze strefy zagrożenia.',
          },
        ],
      },
      {
        title: '3. Postępuj zgodnie z poniższymi wskazaniami',
        steps: [
          {
            code: '3.1.',
            text: 'Monitoruj obszar występowania mieszaniny palnej przy użyciu urządzeń pomiarowych (miernik LEL).',
          },
          {
            code: '3.2.',
            text: 'Ogranicz liczbę ratowników w strefie zagrożenia do niezbędnego minimum.',
          },
          {
            code: '3.3.',
            text: 'W strefie zagrożenia stosuj sprzęt ochrony dróg oddechowych oraz środki ochrony oczu przed błyskiem (przyłbice lub okulary metalizowane, jeśli posiadasz).',
          },
          {
            code: '3.4.',
            text: 'Wyeliminuj potencjalne źródła zapłonu w obszarze mieszaniny palnej. Ratowników w strefie zabezpiecz rozproszonym prądem wody; korzystaj wyłącznie z narzędzi nieiskrzących i urządzeń w wykonaniu przeciwwybuchowym (co najmniej EEx IIC T2).',
          },
          {
            code: '3.5.',
            text: 'Jeżeli nie występuje potrzeba ratowania życia ludzkiego, nie wchodź do strefy (pomieszczenia) zagrożenia.',
          },
          {
            code: '3.6.',
            text: 'Stosując maksymalne środki ostrożności, przeprowadź wentylację pomieszczeń (otwarcie okien, drzwi, wentylacja nadciśnieniowa itp.).',
          },
          {
            code: '3.7.',
            text: 'Gdy nie występuje zagrożenie wybuchem (potwierdzone pomiarami), podejmij próbę zakręcenia zaworu na butli w celu zatrzymania wycieku gazu.',
          },
          {
            code: '3.8.',
            text: 'Po zakręceniu zaworu sprawdź organoleptycznie, czy cała powierzchnia butli pozostaje zimna.',
            notes: [
              'Cała powierzchnia lub jej część jest ciepła (wyraźnie powyżej temp. otoczenia) → przejdź do działań z karty Z1.',
              'Cała powierzchnia pozostaje zimna → dopuszcza się przeniesienie butli w inne miejsce (np. na zewnątrz budynku).',
            ],
          },
          {
            code: '3.9.',
            text: 'Przenoś butlę trzymając za płaszcz — nie trzymaj za zawór ani kołpak i nie przetaczaj butli. Wykorzystaj specjalne wózki lub pasy transportowe.',
          },
        ],
      },
    ],
    handover: [
      {
        title: '1. Gdy zatrzymano wyciek przez zakręcenie zaworu i butla jest zimna',
        details:
          'Po przeprowadzeniu działań z karty Z2 przekaż miejsce zdarzenia właścicielowi/użytkownikowi, sporządzając właściwy dokument przekazania.',
      },
      {
        title: '2. Gdy butla została opróżniona',
        details:
          'Przekaż miejsce zdarzenia właścicielowi/użytkownikowi, wpisując w dokumencie przekazania informację o opróżnieniu butli (szczególnie istotne przy braku wymaganego ciśnienia resztkowego).',
      },
    ],
  },

  Z3: {
    id: 'Z3',
    subtitle: 'Butle niepoddane działaniu ognia/ciepła lub wielokrotnym uderzeniom — nieszczelne, na zewnątrz obiektu',
    severity: 'medium',
    recommendedRadiusMeters: 30,
    sections: [
      {
        title: '2. Wyznacz strefę zagrożenia i ewakuuj z niej ludzi',
        steps: [
          {
            code: '2.1.',
            text: 'Promień strefy zagrożenia wyznacz na podstawie wskazań urządzeń pomiarowych, lecz nie mniejszy niż 30 m.',
          },
          {
            code: '2.2.',
            text: 'Przeprowadź ewakuację osób ze strefy zagrożenia.',
          },
        ],
      },
      {
        title: '3. Postępuj zgodnie z poniższymi wskazaniami',
        steps: [
          {
            code: '3.1.',
            text: 'Monitoruj obszar występowania mieszaniny palnej przy użyciu urządzeń pomiarowych.',
          },
          {
            code: '3.2.',
            text: 'Ogranicz liczbę ratowników w strefie zagrożenia do niezbędnego minimum.',
          },
          {
            code: '3.3.',
            text: 'W strefie zagrożenia stosuj sprzęt ochrony dróg oddechowych oraz środki ochrony oczu przed błyskiem (przyłbice lub okulary metalizowane, jeśli posiadasz).',
          },
          {
            code: '3.4.',
            text: 'Wyeliminuj potencjalne źródła zapłonu w obszarze mieszaniny palnej. Ratowników zabezpiecz rozproszonym prądem wody; używaj narzędzi nieiskrzących i urządzeń przeciwwybuchowych (co najmniej EEx IIC T2).',
          },
          {
            code: '3.5.',
            text: 'Gdy nie występuje zagrożenie wybuchem (potwierdzone pomiarami), podejmij próbę zakręcenia zaworu na butli w celu zatrzymania wycieku.',
          },
          {
            code: '3.6.',
            text: 'Po zakręceniu zaworu sprawdź organoleptycznie, czy cała powierzchnia butli pozostaje zimna.',
            notes: [
              'Powierzchnia jest ciepła (wyraźnie powyżej temp. otoczenia) → przejdź do działań z karty Z1.',
              'Powierzchnia pozostaje zimna → dopuszcza się przeniesienie butli w inne, bezpieczniejsze miejsce.',
            ],
          },
        ],
      },
    ],
    handover: [
      {
        title: '1. Gdy zatrzymano wyciek przez zakręcenie zaworu',
        details:
          'Po przeprowadzeniu działań z karty Z3 przekaż miejsce zdarzenia właścicielowi/użytkownikowi, sporządzając właściwy dokument przekazania.',
      },
      {
        title: '2. Gdy butla została opróżniona',
        details:
          'Przekaż miejsce zdarzenia właścicielowi/użytkownikowi z wpisaniem w dokumencie przekazania informacji o opróżnieniu butli (brak ciśnienia resztkowego).',
      },
    ],
  },

  Z4: {
    id: 'Z4',
    subtitle: 'Butle niepoddane działaniu ognia/ciepła lub wielokrotnym uderzeniom — szczelne',
    severity: 'low',
    recommendedRadiusMeters: null,
    sections: [
      {
        title: '2. Postępuj zgodnie z poniższymi wskazaniami',
        steps: [
          {
            code: '2.1.',
            text: 'Sprawdź organoleptycznie, czy cała powierzchnia butli pozostaje zimna.',
            notes: [
              'Jeżeli cała powierzchnia lub jej część jest ciepła (wyraźnie wyższa niż temp. otoczenia) → przeprowadź działania ratownicze określone w karcie Z1.',
            ],
          },
          {
            code: '2.2.',
            text: 'Gdy temperatura płaszcza jest porównywalna z temperaturą otoczenia, sprawdź szczelność butli (ocena z bliska: zapach, dźwięk gazu, bąbelki, uszkodzenia; sprzęt pomiarowy lub płyn do sprawdzania szczelności).',
            notes: [
              'Jeżeli butla jest nieszczelna → przejdź do karty Z2 (wewnątrz obiektu) lub karty Z3 (na zewnątrz obiektu).',
            ],
          },
          {
            code: '2.3.',
            text: 'Gdy butle są szczelne, a istnieje prawdopodobieństwo, że mogą zostać poddane działaniu ognia/ciepła lub upadkowi z wysokości — przenieś je w bezpieczne miejsce.',
          },
        ],
      },
    ],
    handover: [
      {
        title: '1. Gdy butle znajdują się w miejscu bezpiecznym',
        details:
          'Przekaż miejsce zdarzenia właścicielowi/użytkownikowi, sporządzając właściwy dokument przekazania.',
      },
    ],
  },
};

export const ACETYLENE_SUPPLIERS: readonly AcetyleneSupplierContact[] = [
  {
    name: 'Air Products Sp. z o.o.',
    address: 'ul. Pory 59, 02-757 Warszawa / COK: ul. Kielecka 30, 42-470 Siewierz',
    phones: ['+48 22 440 32 00', '+48 801 100 107'],
    emergencyPhone: '+48 32 672 88 88',
    emergencyNote: '24 godziny',
  },
  {
    name: 'Eurogaz – Gdynia Sp. z o.o.',
    address: 'ul. Czechosłowacka 3, 81-963 Gdynia',
    phones: ['+48 58 66 05 300'],
  },
  {
    name: 'Linde Gaz Polska Sp. z o.o.',
    address: 'Al. Jana Pawła II 41A, 31-864 Kraków',
    phones: ['+48 12 643 92 00'],
    emergencyPhone: '+48 12 643 92 00',
    emergencyNote: 'w godzinach pracy',
  },
  {
    name: 'Messer Polska Sp. z o.o.',
    address: 'ul. Maciejkowicka 30, 41-503 Chorzów',
    phones: ['+48 32 772 60 00'],
    emergencyPhone: '+48 606 11 11 11',
  },
];
