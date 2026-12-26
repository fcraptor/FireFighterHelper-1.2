export type LngFirePresence = 'fire' | 'no_fire';

export type LngScenarioType =
  | 'external_fire'
  | 'jet_fire'
  | 'pool_fire'
  | 'leak_no_fire'
  | 'relief_valve_emission';

export type LngCardId = 'Z1' | 'Z2' | 'Z3' | 'Z4' | 'Z5';

export interface LngProcedureStep {
  code: string;
  text: string;
  subItems?: string[];
  criticalWarning?: string;
}

export interface LngProcedureBlock {
  heading?: string;
  warningBanner?: string;
  recommendedBanner?: string;
  steps: LngProcedureStep[];
}

export interface LngCardSpec {
  id: LngCardId;
  title: string;
  scenarioLabel: string;
  introNote?: string;
  severity: 'critical' | 'high' | 'medium';
  responderZoneMeters: number;
  evacuationZoneLabel?: string;
  blocks: LngProcedureBlock[];
  handoverTitle: string;
  handoverPoints: string[];
}

export interface LngDistributorInfo {
  name: string;
  address: string;
}

/**
 * Zwraca właściwą kartę działań ratowniczych LNG (Z1–Z5)
 * zgodnie ze Standardowymi Zasadami Postępowania KG PSP Nr SZP 7 (grudzień 2025 r.).
 */
export function resolveLngCard(scenario: LngScenarioType): LngCardId {
  switch (scenario) {
    case 'external_fire':
      return 'Z1';
    case 'jet_fire':
      return 'Z2';
    case 'pool_fire':
      return 'Z3';
    case 'leak_no_fire':
      return 'Z4';
    case 'relief_valve_emission':
      return 'Z5';
  }
}

export const LNG_SCENARIOS_BY_FIRE: Record<
  LngFirePresence,
  readonly { scenario: LngScenarioType; cardId: LngCardId; label: string }[]
> = {
  fire: [
    { scenario: 'external_fire', cardId: 'Z1', label: 'Pożar zewnętrzny cysterny' },
    { scenario: 'jet_fire', cardId: 'Z2', label: 'Pożar strumieniowy (Jet Fire)' },
    { scenario: 'pool_fire', cardId: 'Z3', label: 'Pożar rozlewiska (Pool Fire)' },
  ],
  no_fire: [
    { scenario: 'leak_no_fire', cardId: 'Z4', label: 'Wyciek LNG bez pożaru' },
    { scenario: 'relief_valve_emission', cardId: 'Z5', label: 'Emisja z zaworów bezpieczeństwa' },
  ],
};

export const LNG_RECON_STEPS: readonly LngProcedureStep[] = [
  {
    code: '1.1.',
    text: 'Przed dojazdem na miejsce zdarzenia zdobądź jak największą ilość informacji związanych z rodzajem substancji. Poproś o ewentualne przesłanie kart charakterystyki substancji niebezpiecznych.',
  },
  {
    code: '1.2.',
    text: 'Zatrzymaj pojazdy w bezpiecznej odległości. Stosuj się do ogólnie przyjętych zasad w ratownictwie chemicznym. Pamiętaj, że zasięg widocznej chmury nie pokrywa się z zasięgiem strefy niebezpiecznej.',
  },
  {
    code: '1.3.',
    text: 'Jeśli to możliwe, niech dojazd do miejsca zdarzenia odbywa się zgodnie z kierunkiem wiatru.',
  },
  {
    code: '1.4.',
    text: 'Zachowaj odległość od miejsca zdarzenia, jak dla przypadku substancji mogących tworzyć zagrożenie wybuchem — 150 m.',
  },
  {
    code: '1.5.',
    text: 'Zapewnij możliwość wycofania bądź przemieszczenia stosowanych sił i środków.',
  },
  {
    code: '1.6.',
    text: 'W czasie dojazdu uwzględnij zmienne warunki meteorologiczne oraz ukształtowanie terenu i obecność obiektów infrastruktury.',
  },
  {
    code: '1.7.',
    text: 'Dokonaj identyfikacji substancji niebezpiecznej. Cysterna z LNG powinna być oznaczona tablicą pomarańczową 223 / 1972 (wg ADR: schłodzony, skroplony gaz ziemny o wysokiej zawartości metanu, UN 1972) oraz nalepką ostrzegawczą nr 2.1 (gaz palny).',
  },
  {
    code: '1.8.',
    text: 'Pozyskaj od personelu, uczestników i świadków zdarzenia jak największą ilość informacji na temat okoliczności zdarzenia.',
  },
  {
    code: '1.9.',
    text: 'Oceń stan zbiorników na podstawie ich oznak zewnętrznych (możesz użyć lornetki, aparatu fotograficznego itp.). Zwracaj uwagę na wszystkie oznaki mogące świadczyć o źródle ognia w pobliżu zbiorników.',
  },
  {
    code: '1.10.',
    text: 'Jeśli to możliwe, sprawdź kamerą termowizyjną stan zbiornika kriogenicznego — widoczne w kamerze miejscowe obniżenie temperatury cysterny może świadczyć o awarii (rozszczelnieniu zbiornika wewnętrznego).',
  },
  {
    code: '1.11.',
    text: 'Podczas rozpoznania przewiduj, w jaki sposób sytuacja dynamiczna może ulec zmianie. Planuj sytuację na najbliższych 10 min.',
  },
];

const HANDOVER_FIRE_POINTS: string[] = [
  '1) Konieczność dozoru cysterny i nadzorowania atmosfery wokół cysterny (mierniki stężenia metanu, eksplozymetry), ze względu na ryzyko niewidocznych uszkodzeń cysterny, w tym rozszczelnienia przestrzeni (zazwyczaj próżni) pomiędzy płaszczami lub armatury.',
  '2) Konieczność kontrolowania temperatury powłoki zewnętrznej zbiornika (pirometr, kamera termowizyjna).',
  '3) Konieczność zabezpieczenia miejsca zdarzenia przed dostępem osób niepowołanych.',
  '4) Konieczność umieszczenia cysterny na otwartej przestrzeni, w odległości co najmniej 5 m od rowów, zagłębień terenu, studzienek kanalizacyjnych i odpływów.',
  '5) Konieczność umieszczenia cysterny na otwartej przestrzeni, w odległości co najmniej 20 m od innych pojazdów i palnych materiałów, budynków lub budowli.',
  '6) Konieczność przetransportowania pozostałego gazu do zapasowej cysterny lub kontrolowanego wypalenia w pochodni z wykorzystaniem środków firmy transportowej lub SPOT (System Pomocy w Transporcie Materiałów Niebezpiecznych).',
];

const HANDOVER_LEAK_POINTS: string[] = [
  '1) Konieczność dozoru cysterny i nadzorowania atmosfery wokół cysterny (mierniki stężenia metanu, eksplozymetry), ze względu na ryzyko niewidocznych uszkodzeń cysterny, w tym rozszczelnienia przestrzeni (zazwyczaj próżni) pomiędzy płaszczami lub armatury.',
  '2) Konieczność kontrolowania temperatury powłoki zewnętrznej zbiornika (pirometr, kamera termowizyjna).',
  '3) Konieczność sprawdzenia zagłębień, odpływów lub studzienek wokół zdarzenia ze względu na możliwość powstania zamkniętej przez lód fazy ciekłej LNG oraz zalegania par składników cięższych.',
  '4) Konieczność zabezpieczenia miejsca zdarzenia przed dostępem osób niepowołanych.',
  '5) Konieczność umieszczenia cysterny na otwartej przestrzeni, w odległości co najmniej 5 m od rowów, zagłębień terenu, studzienek kanalizacyjnych i odpływów.',
  '6) Konieczność umieszczenia cysterny na otwartej przestrzeni, w odległości co najmniej 20 m od innych pojazdów i palnych materiałów, budynków lub budowli.',
  '7) Konieczność przetransportowania pozostałego gazu do zapasowej cysterny lub kontrolowanego wypalenia w pochodni z wykorzystaniem środków firmy transportowej lub SPOT.',
  '8) Konieczność stosowania środków ochrony osobistej adekwatnych do zagrożenia.',
];

export const LNG_CARDS: Record<LngCardId, LngCardSpec> = {
  Z1: {
    id: 'Z1',
    title: 'Pożar cysterny LNG (Pożar zewnętrzny)',
    scenarioLabel: 'Pożar zewnętrzny podgrzewający cysternę LNG bez udziału LNG w procesie spalania',
    introNote:
      'W tego rodzaju zdarzeniu może dojść do wybuchu BLEVE oraz pożaru kulistego (choć jest to mało prawdopodobne z uwagi na grubą izolację termiczną zbiorników LNG). Szacowany czas podgrzewania cysterny ze sprawnymi zaworami bezpieczeństwa, po którym może wystąpić BLEVE i Fireball, to ok. 45 minut.',
    severity: 'critical',
    responderZoneMeters: 300,
    evacuationZoneLabel: 'Ewakuacja osób postronnych: 1,5 km · Strefa służb: 300 m',
    blocks: [
      {
        steps: [
          {
            code: '1.',
            text: 'Wyznacz strefę ewakuacji dla osób postronnych w odległości 1,5 km od miejsca pożaru.',
          },
          {
            code: '2.',
            text: 'Określ wielkość stref zagrożenia służb ratowniczych na 300 m, a po ugaszeniu pożaru zewnętrznego kontroluj strefę za pomocą posiadanych przyrządów pomiarowych.',
          },
          {
            code: '3.',
            text: 'Dokonaj rozpoznania korzystając z osłony tarczy balistycznej z uwzględnieniem:',
            subItems: [
              'a) określenia miejsca i fazy wyciekającego LNG oraz możliwości zamknięcia wypływu gazu,',
              'b) parametrów cysterny, odczytów z przyrządów na cysternie (poziomowskaz, ciśnieniomierz, wskaźnik temp. fazy ciekłej) i tabliczki znamionowej,',
              'c) warunków meteorologicznych i terenowych.',
            ],
          },
          {
            code: '4.',
            text: 'Jednocześnie z rozpoznaniem podejmij intensywne chłodzenie zbiornika oraz działania zmierzające do ugaszenia pożaru z użyciem dużej ilości wody. Stosuj stanowiska gaśnicze bezobsługowe.',
          },
          {
            code: '5.',
            text: 'Zabezpiecz ciągłe zaopatrzenie wodne do chłodzenia ścianek zbiornika (intensywność min. 10 l/min na 1 m² powierzchni — chłodzenie ma sens tylko, gdy zewnętrzna powłoka jest nienaruszona, a źródło ciepła pochodzi z zewnątrz):',
            subItems: [
              'a) chłodzenie jest skuteczne, jeżeli podawana woda nie odparowuje z powierzchni zbiornika,',
              'b) zawory bezpieczeństwa znajdujące się w strefie fazy ciekłej będą wyrzucać fazę ciekłą,',
              'c) nagrzewanie ścianki suchej (powyżej poziomu skroplonego gazu) jest dużo szybsze i groźniejsze — wytrzymałość stali znacznie spada powyżej 400 °C.',
            ],
          },
          {
            code: '6.',
            text: 'Kontroluj temperaturę powłoki zewnętrznej zbiornika (pirometr, kamera termowizyjna).',
          },
          {
            code: '7.',
            text: 'W przypadku braku skuteczności chłodzenia, objawiającego się choć jedną z oznak — rozważ wycofanie ratowników i postawienie bezobsługowych prądów wody (np. z działek):',
            subItems: [
              'a) podawana woda odparowuje z powierzchni zbiornika,',
              'b) pojawiają się odkształcenia płaszcza zbiornika,',
              'c) drgania cysterny,',
              'd) odgłosy „dudnienia” lub syczenia,',
              'e) zadziałanie zaworu bezpieczeństwa.',
            ],
            criticalWarning:
              'Przy skutecznym chłodzeniu kontynuuj działania i rozważ próbę zgaszenia pożaru zewnętrznego prądami wody.',
          },
          {
            code: '8.',
            text: 'Przygotuj kurtyny wodne i wentylatory w wykonaniu Ex na wypadek zadziałania zaworu bezpieczeństwa po ugaszeniu pożaru zewnętrznego.',
          },
          {
            code: '9.',
            text: 'Przystąp do gaszenia pożaru z uwzględnieniem wymaganej intensywności podawania.',
          },
          {
            code: '10.',
            text: 'Po zgaśnięciu płomienia chłódź cysternę wodą jeszcze przez min. 10–15 minut.',
          },
          {
            code: '11.',
            text: 'W przypadku rozpoznania emisji/wycieku z uszkodzonej armatury przystąp do likwidacji wycieku (kołki, kliny, włóknina zwilżona wodą, opaska dociskowa).',
          },
          {
            code: '12.',
            text: 'Po likwidacji wycieku podejmij próbę przemieszczenia pozostałego gazu do zapasowej cysterny lub kontrolowanego wypalenia w pochodni z wykorzystaniem środków firmy transportowej lub SPOT.',
          },
        ],
      },
    ],
    handoverTitle: 'Przekazanie miejsca zdarzenia — Pożar cysterny LNG (Z1, Z2, Z3)',
    handoverPoints: HANDOVER_FIRE_POINTS,
  },

  Z2: {
    id: 'Z2',
    title: 'Pożar cysterny LNG (Pożar strumieniowy — Jet Fire)',
    scenarioLabel: 'Pożar LNG podczas wycieku z cysterny — pożar strumieniowy (LNG Jet Fire)',
    introNote:
      'Działania przy bezpośrednim kontakcie z LNG wymagają kompletnego ubrania specjalnego, aparatu ODO (LNG wypiera tlen, powoduje odmrożenia zewnętrzne i wewnętrzne), kaptura przeciwogniowego oraz rękawic kriogenicznych. W otwartej przestrzeni LNG najprawdopodobniej nie wybuchnie (wybuch możliwy w przestrzeniach zamkniętych lub częściowo zamkniętych).',
    severity: 'critical',
    responderZoneMeters: 300,
    evacuationZoneLabel: 'Strefa zagrożenia służb: 300 m',
    blocks: [
      {
        steps: [
          {
            code: '1.',
            text: 'Określ wielkość stref zagrożenia służb ratowniczych na 300 m; po ugaszeniu pożaru zewnętrznego kontroluj strefę przyrządami pomiarowymi.',
          },
          {
            code: '2.',
            text: 'Dokonaj rozpoznania korzystając z osłony tarczy balistycznej z uwzględnieniem:',
            subItems: [
              'a) miejsca i fazy wyciekającego LNG oraz możliwości zamknięcia wypływu gazu,',
              'b) parametrów cysterny, odczytów z przyrządów (poziomowskaz, ciśnieniomierz, wskaźnik temp. fazy ciekłej) i tabliczki znamionowej,',
              'c) warunków meteorologicznych i terenowych.',
            ],
          },
          {
            code: '3.',
            text: 'Zorganizuj zaopatrzenie wodne uwzględniające intensywność podawania wody do chłodzenia ścianek cysterny — 10 l/(m²·min).',
          },
          {
            code: '4.',
            text: 'Spraw kurtyny wodne i stacjonarne rozproszone prądy wody w celu ograniczenia promieniowania cieplnego (średnio 220 kW/m² — aż 157% promieniowania pożaru benzyny 140 kW/m², co znacznie utrudnia podejście).',
          },
          {
            code: '5.',
            text: 'Ewentualnie przygotuj wentylatory w wykonaniu Ex do rozcieńczania medium palnego.',
          },
          {
            code: '6.',
            text: 'Prowadź bezobsługowe chłodzenie zbiornika (rozproszone prądy wody). Ustaw prądy tak, aby:',
            subItems: [
              'a) nie podwyższać temperatury powierzchni cysterny, która naturalnie obniża swoją temperaturę przez rozprężanie gazu,',
              'b) nie dopuścić do ugaszenia pożaru przy braku możliwości zamknięcia wypływu gazu,',
              'c) nie podawać prądów wody na zawory bezpieczeństwa,',
            ],
            criticalWarning: 'd) BEZWZGLĘDNIE nie dopuścić do dostania się wody do wnętrza chłodzonego zbiornika!',
          },
          {
            code: '7.',
            text: 'Kontroluj temperatury zbiornika (pirometr, kamera termowizyjna).',
          },
          {
            code: '8.',
            text: 'Kontroluj odczyty z przyrządów pomiarowych na cysternie (poziomowskaz, ciśnieniomierz, wskaźnik temperatury fazy ciekłej).',
          },
          {
            code: '9.',
            text: 'Prowadź kontrolowane wypalanie ulatniającego się gazu w cysternie.',
          },
        ],
      },
    ],
    handoverTitle: 'Przekazanie miejsca zdarzenia — Pożar cysterny LNG (Z1, Z2, Z3)',
    handoverPoints: HANDOVER_FIRE_POINTS,
  },

  Z3: {
    id: 'Z3',
    title: 'Pożar cysterny LNG (Pożar rozlewiska — Pool Fire)',
    scenarioLabel: 'Pożar LNG podczas wycieku z cysterny — pożar rozlewiska (LNG Pool Fire)',
    severity: 'critical',
    responderZoneMeters: 300,
    evacuationZoneLabel: 'Strefa zagrożenia służb: 300 m',
    blocks: [
      {
        heading: 'Działania podstawowe i chłodzenie cysterny',
        steps: [
          {
            code: '1.',
            text: 'Określ wielkość stref zagrożenia służb ratowniczych na 300 m; po ugaszeniu pożaru zewnętrznego kontroluj strefę przyrządami pomiarowymi.',
          },
          {
            code: '2.',
            text: 'Dokonaj rozpoznania zza osłony tarczy balistycznej (miejsce i faza wycieku, możliwość zamknięcia wypływu, odczyty z przyrządów na cysternie i tabliczka znamionowa, warunki meteo i terenowe).',
          },
          {
            code: '3.',
            text: 'Zorganizuj zaopatrzenie wodne na potrzeby chłodzenia ścianek cysterny — intensywność 10 l/(m²·min).',
          },
          {
            code: '4.',
            text: 'Spraw kurtyny wodne i stacjonarne prądy rozproszone w celu ograniczenia bardzo wysokiego promieniowania cieplnego (śr. 220 kW/m² = 157% pożaru benzyny).',
          },
          {
            code: '5.',
            text: 'Ewentualnie przygotuj wentylatory w wykonaniu Ex do rozcieńczania medium palnego.',
          },
          {
            code: '6.',
            text: 'Prowadź bezobsługowe chłodzenie zbiornika prądami rozproszonymi tak, aby: (a) nie ogrzewać naturalnie schładzającej się cysterny, (b) nie ugasić płomienia przy braku możliwości zamknięcia wypływu, (c) nie podawać wody na zawory bezpieczeństwa.',
            criticalWarning: 'd) BEZWZGLĘDNIE nie dopuścić do dostania się wody do wnętrza chłodzonego zbiornika!',
          },
          {
            code: '7–9.',
            text: 'Kontroluj temperatury zbiornika (pirometr/termowizja) i odczyty z jego przyrządów; prowadź kontrolowane wypalanie ulatniającego się gazu.',
          },
        ],
      },
      {
        heading: '10. Działania gaśnicze w natarciu (podawanie ZGODNIE z kierunkiem wiatru)',
        warningBanner:
          'UŻYCIE WODY ORAZ PIANY CIĘŻKIEJ NA ROZLEWISKO LNG JEST ZABRONIONE! Woda gwałtownie zwiększa parowanie LNG i intensywność pożaru (ryzyko RPT). Wodę dopuszcza się wyłącznie do chłodzenia korpusu cysterny bez kontaktu z wyciekającym LNG.',
        recommendedBanner:
          'ZALECANE NA ROZLEWISKO: Piana lekka (500:1 ±50) oraz łączenie z proszkiem gaśniczym.',
        steps: [
          {
            code: 'Piana:',
            text: 'Połóż pianę lekką (liczba spienienia 500:1 ±50, wydajność 10 l/(min·m²)). Warstwa wysokości 1,2 m ogranicza promieniowanie cieplne o ok. 90% w 60 s — woda z piany tworzy taflę lodu z „kominami lodowymi”. Ze względu na degradację podawaj pianę regularnie (rekomendowane: co 1 min przez 30 s).',
            subItems: [
              'Przy braku generatorów piany lekkiej lub ograniczeniach dostępu można łagodnie podać pośrednio pianę średnią na przeszkodę (jeśli nie intensyfikuje pożaru).',
              'NIE UŻYWAĆ PIANY CIĘŻKIEJ — ZABRONIONE!',
            ],
          },
          {
            code: 'Proszek:',
            text: 'Zalecany wyłącznie pod warunkiem możliwości położenia piany lekkiej bezpośrednio po ugaszeniu (duże ryzyko ponownego zapłonu). Zapewnij obserwatora wspierającego operatora działka proszkowego.',
            subItems: [
              'Po ugaszeniu monitoruj stężenie LNG (DGW = 5%, GGW = 15%) — również na obrzeżach i poza widoczną chmurą — oraz zastosuj kurtyny wodne.',
              'Rekomenduje się łączenie proszku gaśniczego i piany lekkiej.',
            ],
          },
          {
            code: 'Obrona:',
            text: 'Podaj rozproszone prądy wody na sąsiednie obiekty w celu ochrony przed promieniowaniem cieplnym. Po ugaszeniu pożaru postępuj jak w Karcie Z4 (Wyciek LNG bez pożaru).',
          },
        ],
      },
    ],
    handoverTitle: 'Przekazanie miejsca zdarzenia — Pożar cysterny LNG (Z1, Z2, Z3)',
    handoverPoints: HANDOVER_FIRE_POINTS,
  },

  Z4: {
    id: 'Z4',
    title: 'Wyciek LNG bez pożaru',
    scenarioLabel: 'Rozszczelnienie i wyciek LNG z cysterny/zbiornika bez zapłonu',
    severity: 'high',
    responderZoneMeters: 150,
    evacuationZoneLabel: 'Strefa zagrożenia wokół cysterny: 150 m',
    blocks: [
      {
        warningBanner:
          'ZAKAZ podawania wody lub piany ciężkiej bezpośrednio na rozlewisko LNG — wzmaga to ogrzewanie i gwałtowne odparowanie LNG (ryzyko RPT).',
        steps: [
          {
            code: '1.',
            text: 'Wyznacz strefę zagrożenia wokół cysterny / zbiornika — 150 m.',
          },
          {
            code: '2.',
            text: 'Wyeliminuj wszystkie źródła zapłonu ze strefy zagrożenia.',
          },
          {
            code: '3.',
            text: 'Dokonaj rozpoznania zza osłony tarczy balistycznej (ewentualne uszkodzenia cysterny, odczyty z przyrządów na cysternie, tabliczka znamionowa, warunki meteo i terenowe).',
          },
          {
            code: '4.',
            text: 'Ogranicz rozprzestrzenianie chmury gazu poprzez sprawienie kurtyn wodnych i stacjonarnych prądów rozproszonych pod kątem prostym do kierunku wiatru od strony zawietrznej. Pamiętaj: blisko wycieku (-161 °C) gaz ściele się nisko, a dalej po ogrzaniu powyżej -107 °C unosi się w górę.',
          },
          {
            code: '5.',
            text: 'Zorganizuj zaopatrzenie wodne odpowiednio do sprawionych kurtyn i prądów rozproszonych.',
          },
          {
            code: '6.',
            text: 'Ewentualnie ogranicz rozprzestrzenianie chmury przy użyciu wentylatorów w wykonaniu Ex.',
          },
          {
            code: '7.',
            text: 'Monitoruj eksplozymetrem stężenie LNG (metanu) w powietrzu (DGW = 5%, GGW = 15%) — również na obrzeżach i poza widoczną chmurą. Bezpieczny poziom stężenia to do 50% DGW (tj. 2,5%). Sprawdź przestrzenie zamknięte i częściowo zamknięte (ryzyko wybuchu).',
          },
          {
            code: '8.',
            text: 'Ogranicz odparowywanie rozlewiska LNG poprzez położenie piany lekkiej (500:1 ±50, wydajność 10 l/(min·m²), warstwa 1,2 m; uzupełniaj co 1 min przez 30 s z uwagi na degradację). Woda z piany zamarza tworząc taflę lodu ograniczającą parowanie.',
          },
          {
            code: '9.',
            text: 'Dokonaj likwidacji wycieku poprzez:',
            subItems: [
              'a) użycie przycisku awaryjnego — cysterny LNG posiadają z obu stron przycisk awaryjny odcinający wypływ przez zawór,',
              'b) zakręcenie zaworu awaryjnego,',
              'c) techniki uszczelniania (kołki, kliny, włóknina, opaska dociskowa) właściwe dla poziomu specjalistycznego — wyłącznie w sprzęcie Ex i ochronie kriogenicznej (rękawice kriogeniczne).',
            ],
          },
          {
            code: '10.',
            text: 'Podejmij próbę przemieszczenia pozostałego LNG do zapasowej cysterny przystosowanej do przewozu LNG (przewody kriogeniczne, środki firmy transportowej lub SPOT).',
          },
        ],
      },
    ],
    handoverTitle: 'Przekazanie miejsca zdarzenia — Wyciek LNG bez pożaru (Z4, Z5)',
    handoverPoints: HANDOVER_LEAK_POINTS,
  },

  Z5: {
    id: 'Z5',
    title: 'Emisja LNG z zaworów bezpieczeństwa',
    scenarioLabel: 'Okresowy wyrzut gazu przez zawory bezpieczeństwa (kominy / rury odprężające)',
    introNote:
      'Zjawisko może wystąpić podczas transportu drogowego/kolejowego lub regazyfikacji LNG, gdy okresowy wzrost ciśnienia w zbiorniku kompensowany jest wyrzutem przez otwory umieszczone powyżej zbiornika.',
    severity: 'medium',
    responderZoneMeters: 150,
    evacuationZoneLabel: 'Strefa zagrożenia wokół cysterny: 150 m',
    blocks: [
      {
        steps: [
          {
            code: '1.',
            text: 'Wyznacz strefę zagrożenia wokół cysterny / zbiornika — 150 m.',
          },
          {
            code: '2.',
            text: 'Wyeliminuj źródła zapłonu ze strefy zagrożenia.',
          },
          {
            code: '3.',
            text: 'Dokonaj rozpoznania (ewentualne uszkodzenia cysterny, odczyty z przyrządów na cysternie — poziomowskaz, ciśnieniomierz, wskaźnik temp. fazy ciekłej — tabliczka znamionowa, warunki meteo i terenowe).',
          },
          {
            code: '4.',
            text: 'Sprawdź kamerą termowizyjną stan zbiornika kriogenicznego — miejscowe obniżenie temperatury cysterny może świadczyć o awarii (rozszczelnieniu zbiornika wewnętrznego).',
          },
          {
            code: '5.',
            text: 'W przypadku dodatkowego wycieku fazy ciekłej natychmiast zastosuj działania z Karty Z4 (Wyciek LNG bez pożaru).',
          },
          {
            code: '6.',
            text: 'Monitoruj eksplozymetrem stężenie LNG (metanu) w powietrzu (DGW = 5%, GGW = 15%) — także na obrzeżach i poza widoczną chmurą. Bezpieczny poziom stężenia nie powinien przekraczać 50% DGW (tj. 2,5%). Sprawdź przestrzenie zamknięte i częściowo zamknięte.',
          },
          {
            code: '7.',
            text: 'Jeżeli zjawisko nie ustępuje, traktuj je jako wyciek fazy gazowej i przejdź do działań właściwych dla Karty Z4 (Wyciek LNG bez pożaru).',
          },
        ],
      },
    ],
    handoverTitle: 'Przekazanie miejsca zdarzenia — Wyciek LNG bez pożaru (Z4, Z5)',
    handoverPoints: HANDOVER_LEAK_POINTS,
  },
};

export const LNG_DISTRIBUTORS: readonly LngDistributorInfo[] = [
  {
    name: 'PGNiG Obrót Detaliczny sp. z o.o., Grupa ORLEN',
    address: 'ul. Jana Kazimierza 3, 01-248 Warszawa',
  },
  {
    name: 'Duon Dystrybucja sp. z o.o.',
    address: 'ul. Batorowska 15, Wysogotowo k. Poznania, 62-081 Przeźmierowo',
  },
  {
    name: 'Barter S.A.',
    address: 'ul. Legionowa 28, 15-281 Białystok',
  },
];
