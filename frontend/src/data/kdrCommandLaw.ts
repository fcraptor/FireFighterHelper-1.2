export interface LawSubPoint {
  letter: string;
  text: string;
}

export interface LawPoint {
  num: string;
  text: string;
  subPoints?: readonly LawSubPoint[];
}

export const KDR_CMD_HEADER = {
  chapter: 'Rozdział 6',
  title: 'Kierowanie działaniem ratowniczym',
} as const;

export const PARAGRAPH_21 = {
  ust1: 'Kierowanie działaniem ratowniczym rozpoczyna się z chwilą przybycia na miejsce zdarzenia pierwszych sił i środków podmiotów KSRG oraz stwierdzenia, w wyniku przeprowadzonego na miejscu zdarzenia rozpoznania sytuacji, zasadności podjęcia działań ratowniczych.',
  ust2Lead: 'Kierowanie działaniem ratowniczym ustaje z chwilą wykonania działań ratowniczych, w tym:',
  ust2Points: [
    {
      num: '1)',
      text: 'udzielenia medycznych działań ratowniczych osobom poszkodowanym na miejscu zdarzenia oraz przekazania ich jednostkom systemu Państwowego Ratownictwa Medycznego albo osobie wykonującej zawód medyczny w podmiocie leczniczym;',
    },
    {
      num: '2)',
      text: 'przekazania terenu, obiektu lub mienia objętego działaniem ratowniczym właścicielowi, zarządcy, użytkownikowi lub przedstawicielowi organu administracji rządowej lub samorządu terytorialnego albo Policji lub straży gminnej (miejskiej), a w przypadku braku możliwości ich ustalenia lub nieobecności na miejscu zdarzenia - zgłoszenia tego faktu do właściwego terytorialnie stanowiska kierowania.',
    },
  ] as readonly LawPoint[],
} as const;

export const PARAGRAPH_22 = {
  ust1: 'Działaniem ratowniczym kieruje uprawniona osoba oznakowana w sposób widoczny dla innych uczestników działań ratowniczych.',
  ust2Lead:
    'Kierujący działaniem ratowniczym, zwany dalej „kierującym”, kieruje działaniami sił i środków podmiotów KSRG i innych podmiotów uczestniczących w działaniu ratowniczym przez:',
  ust2Points: [
    { num: '1)', text: 'wydawanie rozkazów lub poleceń oraz kontrolę ich wykonania;' },
    { num: '2)', text: 'nadzorowanie realizacji zasad i procedur ratowniczych ujętych w planach ratowniczych;' },
    { num: '3)', text: 'ostrzeganie o rodzajach i zasięgu zagrożenia oraz ewentualnym stopniu ryzyka planowanego działania ratowniczego.' },
  ] as readonly LawPoint[],
  ust3Lead: 'Kierujący organizuje działania ratownicze z uwzględnieniem:',
  ust3Points: [
    { num: '1)', text: 'rodzaju i skali zdarzenia;' },
    { num: '2)', text: 'liczby osób poszkodowanych lub bezpośrednio zagrożonych;' },
    { num: '3)', text: 'występujących zagrożeń oraz prognozy ich rozwoju.' },
  ] as readonly LawPoint[],
  ust4: 'Podczas działań związanych z zagrożeniami CBRNE zabezpieczenie dowodów w celu wykrycia sprawcy może mieć priorytet nad działaniami ratowniczymi niezwiązanymi z bezpośrednim ratowaniem życia i zdrowia ludzi. Decyzja w tym przedmiocie zostaje podjęta w uzgodnieniu z kierującym działaniami antyterrorystycznymi, o którym mowa w art. 18 ustawy z dnia 10 czerwca 2016 r. o działaniach antyterrorystycznych (Dz. U. z 2025 r. poz. 194 oraz z 2026 r. poz. 815).',
} as const;

export const PARAGRAPH_23 = {
  lead: 'Wyróżnia się trzy poziomy kierowania działaniem ratowniczym:',
  levels: [
    {
      level: 'interwencyjny' as const,
      num: '1)',
      text: 'interwencyjny - realizowany w strefie zagrożenia lub w strefie działań ratowniczych, w celu realizowania czynności ratowniczych oraz zapewnienia bezpieczeństwa ratownikom; kierowaniu interwencyjnemu podlegają siły nieprzekraczające wielkością jednej kompanii;',
    },
    {
      level: 'taktyczny' as const,
      num: '2)',
      text: 'taktyczny - realizowany na granicy strefy zagrożenia lub poza nią w celu wykonania przyjętych taktyk lub określonej strategii oraz nadzoru nad kierowaniem interwencyjnym; kierowaniu taktycznemu podlegają siły nieprzekraczające wielkością jednego batalionu lub siły, w których składzie znajduje się co najmniej jedna specjalistyczna grupa ratownicza;',
    },
    {
      level: 'strategiczny' as const,
      num: '3)',
      text: 'strategiczny - realizowany w celu określenia i przyjęcia niezbędnej strategii w likwidowaniu zagrożenia oraz nadzoru nad kierowaniem taktycznym; kierowaniu strategicznemu podlegają siły przekraczające wielkością jeden batalion lub oddziały i pododdziały odwodów operacyjnych na obszarze województwa lub centralnego odwodu operacyjnego w sile przekraczającej wielkością jedną kompanię.',
    },
  ],
} as const;

export const PARAGRAPH_24 = {
  ust1Lead:
    'Kierowanie interwencyjne przejmują ratownicy z jednostek ochrony przeciwpożarowej, posiadający kwalifikacje do kierowania działaniem ratowniczym, właściwi ze względu na obszar chroniony, w kolejności:',
  ust1Points: [
    { num: '1)', text: 'strażak ratownik ochotniczej straży pożarnej;' },
    { num: '2)', text: 'komendant gminny ochrony przeciwpożarowej, jeżeli jest strażakiem ratownikiem ochotniczej straży pożarnej;' },
    { num: '3)', text: 'strażak jednostki ochrony przeciwpożarowej;' },
    { num: '4)', text: 'dowódca zastępu Państwowej Straży Pożarnej;' },
    { num: '5)', text: 'dowódca sekcji Państwowej Straży Pożarnej;' },
    { num: '6)', text: 'zastępca dowódcy zmiany Państwowej Straży Pożarnej;' },
    { num: '7)', text: 'dowódca zmiany Państwowej Straży Pożarnej;' },
    { num: '8)', text: 'zastępca dowódcy jednostki ratowniczo-gaśniczej Państwowej Straży Pożarnej;' },
    { num: '9)', text: 'dowódca jednostki ratowniczo-gaśniczej Państwowej Straży Pożarnej.' },
  ] as readonly LawPoint[],
  ust2: 'W przypadku braku kierującego, o którym mowa w ust. 1, kierowanie interwencyjne przejmuje ratownik z podmiotu KSRG niebędącego jednostką ochrony przeciwpożarowej.',
  ust3: 'Kierowanie interwencyjne podczas działań ratowniczych z udziałem specjalistycznej grupy ratowniczej, w realizowanej przez nią części zadań, jest organizowane przez jej dowódcę.',
  ust4: 'Kierowanie interwencyjne może przejąć kierujący, o którym mowa w § 25 ust. 1 pkt 3, 4 i 5 oraz w § 26 ust. 1.',
  ust5: 'Udział w kierowaniu interwencyjnym przez zasoby ratownicze podmiotów KSRG niebędących jednostkami ochrony przeciwpożarowej oraz innych podmiotów ratowniczych może określać właściwy terytorialnie plan ratowniczy.',
} as const;

export const PARAGRAPH_25 = {
  ust1Lead: 'Kierowanie taktyczne przejmują w następującej kolejności:',
  ust1Points: [
    { num: '1)', text: 'zastępca dowódcy jednostki ratowniczo-gaśniczej Państwowej Straży Pożarnej właściwej dla miejsca powstania zdarzenia;' },
    { num: '2)', text: 'dowódca jednostki ratowniczo-gaśniczej Państwowej Straży Pożarnej właściwej dla miejsca powstania zdarzenia;' },
    { num: '3)', text: 'oficer lub aspirant wyznaczony przez komendanta powiatowego (miejskiego) Państwowej Straży Pożarnej do kierowania w jego imieniu i na jego polecenie;' },
    { num: '4)', text: 'zastępca komendanta powiatowego (miejskiego) Państwowej Straży Pożarnej;' },
    { num: '5)', text: 'komendant powiatowy (miejski) Państwowej Straży Pożarnej.' },
  ] as readonly LawPoint[],
  ust2: 'Kierowanie taktyczne jest realizowane ze stałego lub z ruchomego stanowiska dowodzenia, usytuowanego w miejscu umożliwiającym ocenę rozwoju sytuacji.',
  ust3: 'Kierowanie taktyczne może przejąć kierujący z poziomu strategicznego.',
} as const;

export const PARAGRAPH_26 = {
  ust1Lead: 'Kierowanie strategiczne przejmują w następującej kolejności:',
  ust1Points: [
    { num: '1)', text: 'oficer wyznaczony przez komendanta wojewódzkiego Państwowej Straży Pożarnej do kierowania w jego imieniu i na jego polecenie;' },
    { num: '2)', text: 'zastępca komendanta wojewódzkiego Państwowej Straży Pożarnej;' },
    { num: '3)', text: 'komendant wojewódzki Państwowej Straży Pożarnej;' },
    { num: '4)', text: 'oficer wyznaczony przez Komendanta Głównego Państwowej Straży Pożarnej do kierowania w jego imieniu i na jego polecenie;' },
    { num: '5)', text: 'zastępca Komendanta Głównego Państwowej Straży Pożarnej;' },
    { num: '6)', text: 'Komendant Główny Państwowej Straży Pożarnej.' },
  ] as readonly LawPoint[],
  ust2: 'Kierowanie strategiczne jest realizowane ze stałego lub z ruchomego stanowiska dowodzenia, usytuowanego poza strefą kierowania taktycznego lub ze stanowisk kierowania, o których mowa w § 52.',
  ust3: 'Kierowanie strategiczne podczas działań ratowniczych z wykorzystaniem batalionów centralnego odwodu operacyjnego może być prowadzone przez dowódcę odwodu operacyjnego na obszarze województwa.',
} as const;

export const PARAGRAPH_27 = {
  ust1Lead: 'Kierowanie interwencyjne polega na:',
  ust1Points: [
    { num: '1)', text: 'ustaleniu rodzaju zagrożeń oraz wyznaczeniu strefy zagrożenia;' },
    { num: '2)', text: 'przydzielaniu zadań dla rot lub pododdziałów;' },
    { num: '3)', text: 'ocenie sytuacji i prognozie jej rozwoju w zakresie potrzeb zasobów ratowniczych;' },
    { num: '4)', text: 'ustaleniu sposobów i metod poszukiwania zagrożonych i poszkodowanych osób oraz wykonywaniu medycznych działań ratowniczych;' },
    { num: '5)', text: 'zorganizowaniu ewakuacji ludności i zwierząt poza strefę zagrożenia;' },
    { num: '6)', text: 'zorganizowaniu dekontaminacji wstępnej;' },
    { num: '7)', text: 'analizowaniu czasu pracy poszczególnych zespołów w strefie działań ratowniczych, w tym czasu pracy w ubraniach ochronnych i sprzęcie ochrony układu oddechowego ratowników;' },
    { num: '8)', text: 'nadzorowaniu skuteczności działania ratowniczego oraz zachowania bezpiecznych warunków jego prowadzenia;' },
    { num: '9)', text: 'organizowaniu łączności dla podmiotów KSRG biorących udział w działaniu ratowniczym;' },
    { num: '10)', text: 'analizowaniu zużycia sprzętu i środków gaśniczych, pochłaniających i neutralizujących;' },
    { num: '11)', text: 'współdziałaniu z koordynatorem medycznych działań ratowniczych i kierującym akcją medyczną;' },
    { num: '12)', text: 'zgłoszeniu zapotrzebowania na niezbędne siły i środki podmiotów KSRG;' },
    { num: '13)', text: 'zorganizowaniu wsparcia logistycznego;' },
    { num: '14)', text: 'przekazywaniu informacji o prowadzonych działaniach ratowniczych do stanowiska kierowania komendanta Państwowej Straży Pożarnej;' },
    { num: '15)', text: 'dokumentowaniu, według potrzeb, prowadzonych działań ratowniczych na miejscu zdarzenia;' },
    { num: '16)', text: 'współdziałaniu ze środkami masowego przekazu;' },
    { num: '17)', text: 'współdziałaniu z innymi podmiotami uczestniczącymi w działaniu ratowniczym.' },
  ] as readonly LawPoint[],
  ust2Lead: 'Kierowanie taktyczne polega na:',
  ust2Points: [
    { num: '1)', text: 'ocenie zagrożenia przez ustalenie jego charakteru i prognozowanie rozwoju;' },
    { num: '2)', text: 'podziale strefy działań ratowniczych na odcinki bojowe i wyznaczeniu zadań dla dowódców odcinków bojowych;' },
    { num: '3)', text: 'zorganizowaniu ewakuacji zagrożonej ludności i zwierząt poza strefę zagrożenia;' },
    { num: '4)', text: 'współdziałaniu z koordynatorem medycznych działań ratowniczych i kierującym akcją medyczną;' },
    { num: '5)', text: 'ocenie wielkości zapotrzebowania na siły i środki podmiotów KSRG;' },
    { num: '6)', text: 'wyznaczeniu miejsca kierowania działaniami ratowniczymi i jego oznakowaniu;' },
    { num: '7)', text: 'analizowaniu oraz likwidowaniu, ograniczeniu lub zwiększeniu strefy zagrożenia;' },
    { num: '8)', text: 'koordynowaniu zmian sił ratowniczych, w tym ich wprowadzaniu do i wyprowadzaniu ze strefy działań ratowniczych;' },
    { num: '9)', text: 'zorganizowaniu wsparcia logistycznego;' },
    { num: '10)', text: 'nadzorowaniu skuteczności działania ratowniczego oraz zachowaniu bezpiecznych warunków jego prowadzenia;' },
    { num: '11)', text: 'analizowaniu i korygowaniu wydzielonej strefy działań ratowniczych;' },
    { num: '12)', text: 'organizowaniu punktów przyjęcia sił i środków podmiotów KSRG i innych podmiotów uczestniczących w działaniu ratowniczym;' },
    { num: '13)', text: 'współdziałaniu ze środkami masowego przekazu lub na wyznaczeniu oficera prasowego do współpracy ze środkami masowego przekazu;' },
    { num: '14)', text: 'zorganizowaniu łączności dla podmiotów KSRG uczestniczących w działaniu ratowniczym;' },
    { num: '15)', text: 'minimalizowaniu wśród ratowników skutków stresu pourazowego powstałego podczas działań ratowniczych;' },
    { num: '16)', text: 'dokumentowaniu według potrzeb prowadzonych działań ratowniczych na miejscu zdarzenia;' },
    { num: '17)', text: 'współdziałaniu z innymi podmiotami uczestniczącymi w działaniu ratowniczym.' },
  ] as readonly LawPoint[],
  ust3Lead: 'Kierowanie strategiczne polega na:',
  ust3Points: [
    { num: '1)', text: 'ocenie zagrożenia przez ustalenie jego charakteru i prognozowanie rozwoju;' },
    { num: '2)', text: 'określeniu strategii działania ratowniczego;' },
    { num: '3)', text: 'podziale strefy działań ratowniczych na odcinki bojowe oraz wyznaczeniu zadań dla dowódców odcinków bojowych;' },
    { num: '4)', text: 'nadzorowaniu zadań prowadzonych przez podległe siły i środki podmiotów KSRG;' },
    { num: '5)', text: 'wyznaczeniu miejsca kierowania działaniami ratowniczymi;' },
    { num: '6)', text: 'informowaniu ewakuowanej ludności o miejscach organizowanej pomocy medycznej i humanitarnej;' },
    { num: '7)', text: 'dowodzeniu siłami odwodów operacyjnych na obszarze województwa lub centralnego odwodu operacyjnego albo na wprowadzaniu ich na wyznaczone odcinki bojowe;' },
    { num: '8)', text: 'koordynowaniu łączności na potrzeby kierowania strategicznego i taktycznego;' },
    { num: '9)', text: 'powołaniu sztabu w celu realizacji zadań, o których mowa w § 29 ust. 2;' },
    { num: '10)', text: 'wyznaczeniu zespołu prasowego do współpracy ze środkami masowego przekazu;' },
    { num: '11)', text: 'współdziałaniu z innymi podmiotami uczestniczącymi w działaniu ratowniczym.' },
  ] as readonly LawPoint[],
} as const;

export const PARAGRAPH_28 = {
  ust1: 'Przejmowanie kierowania interwencyjnego, taktycznego lub strategicznego podlega zgłoszeniu do właściwego terytorialnie stanowiska kierowania oraz odnotowaniu w dokumentacji.',
  ust2: 'W przypadku przybycia na miejsce zdarzenia osób tej samej hierarchii, które powinny przejąć kierowanie działaniem ratowniczym, kierowanie przejmuje ta osoba, dla której miejsce powstania zdarzenia jest przyporządkowane administracyjnie.',
  ust3: 'W zakładach, w których funkcjonują zakładowe służby ratownicze lub zakładowe straże pożarne, zasady kierowania działaniem ratowniczym na poziomie interwencyjnym i taktycznym określają plany działań ratowniczych zakładu, o których mowa w przepisach wydanych na podstawie art. 22 ust. 2 ustawy z dnia 24 sierpnia 1991 r. o ochronie przeciwpożarowej.',
  ust4: 'Uruchomienie kierowania taktycznego lub strategicznego nie powoduje ograniczenia obowiązków, jakie spoczywają na osobach prowadzących odpowiednio kierowanie interwencyjne lub taktyczne.',
} as const;

export const PARAGRAPH_29 = {
  ust1: 'Kierujący na poziomie interwencyjnym i taktycznym może powołać sztab.',
  ust2Lead: 'Do zadań sztabu należy:',
  ust2Points: [
    { num: '1)', text: 'analizowanie rodzaju zagrożenia oraz prognozowanie jego rozwoju dla ludzi, zwierząt, środowiska lub mienia;' },
    { num: '2)', text: 'szacowanie sił i środków niezbędnych do ograniczenia lub likwidacji zagrożenia;' },
    { num: '3)', text: 'wypracowywanie taktyki prowadzenia działań ratowniczych;' },
    { num: '4)', text: 'analizowanie funkcjonowania łączności na potrzeby kierowania działaniami ratowniczymi;' },
    { num: '5)', text: 'analizowanie stanu zabezpieczenia logistycznego;' },
    { num: '6)', text: 'analizowanie stanu zabezpieczenia medycznego;' },
    { num: '7)', text: 'analizowanie stanu zabezpieczenia sanitarnego, socjalnego i wsparcia psychologicznego;' },
    { num: '8)', text: 'analizowanie zużycia środków gaśniczych, pochłaniających, neutralizatorów oraz zniszczenia sprzętu ratowniczego;' },
    { num: '9)', text: 'dokumentowanie przebiegu działań ratowniczych;' },
    {
      num: '10)',
      text: 'gromadzenie informacji i danych na temat warunków ochrony przeciwpożarowej, mających wpływ na działania ratownicze, w tym skuteczność tych działań i bezpieczeństwo ekip ratowniczych, w szczególności dotyczących:',
      subPoints: [
        {
          letter: 'a)',
          text: 'rozwiązań i uwarunkowań architektonicznych, konstrukcyjnych, materiałowych, instalacyjnych, technologicznych oraz innych technicznych, występujących w obrębie obiektu budowlanego lub terenu, w tym w zakresie dojazdu pożarowego i zaopatrzenia w wodę oraz zastosowanych czynnych i biernych zabezpieczeń przeciwpożarowych,',
        },
        {
          letter: 'b)',
          text: 'funkcjonowania rozwiązań organizacyjnych z zakresu ochrony przeciwpożarowej, w tym dotyczących utrzymania obiektu budowlanego, terenu oraz instalacji i urządzeń przeciwpożarowych, użytkowych lub technologicznych, sposobu postępowania na wypadek pożaru, klęski żywiołowej lub innego miejscowego zagrożenia oraz przyjętego scenariusza pożarowego,',
        },
        {
          letter: 'c)',
          text: 'dostępności i użyteczności dokumentacji oraz innych źródeł informacji i danych dotyczących obiektu budowlanego lub terenu, w tym instrukcji bezpieczeństwa pożarowego lub wyciągu z tej instrukcji, książki obiektu budowlanego, planu operacyjno-ratowniczego, dokumentacji projektowej, dokumentacji technologicznej;',
        },
      ],
    },
    { num: '11)', text: 'dokumentowanie decyzji podjętych przez szefa sztabu;' },
    { num: '12)', text: 'gromadzenie danych dotyczących udziału sił i środków w działaniach ratowniczych oraz wniosków z pracy sztabu;' },
    { num: '13)', text: 'planowanie miejsc na przyjęcie dodatkowych sił i środków oraz wskazanie miejsc do zakwaterowania i odpoczynku ratowników;' },
    { num: '14)', text: 'przygotowanie miejsc do współdziałania kierującego ze środkami masowego przekazu;' },
    { num: '15)', text: 'przygotowanie miejsc do współdziałania kierującego z organami władzy publicznej;' },
    { num: '16)', text: 'planowanie czynności dla podmiotów wspomagających działania ratownicze oraz dla wolontariuszy, o których mowa w ustawie z dnia 24 kwietnia 2003 r. o działalności pożytku publicznego i o wolontariacie (Dz. U. z 2025 r. poz. 1338).' },
  ] as readonly LawPoint[],
} as const;

export const PARAGRAPH_30 =
  'Przepisy niniejszego rozdziału nie dotyczą kierowania działaniami ratowniczymi realizowanymi na podstawie przepisów prawa lotniczego, morskiego lub górniczego oraz w zakresie bezpieczeństwa i ratownictwa w górach i na zorganizowanych terenach narciarskich.';
