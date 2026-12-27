# Polityka Prywatności aplikacji FireFighter Helper

**Data ostatniej aktualizacji:** 27 grudnia 2026 r.  
**Nazwa aplikacji:** FireFighter Helper (`com.firefighter.helper`)  
**Kontakt w sprawach prywatności:** pomocnik.strazaka@gmail.com

---

## 1. Informacje ogólne

Niniejsza Polityka Prywatności wyjaśnia, jakie dane są przetwarzane podczas korzystania z aplikacji mobilnej **FireFighter Helper**, w jakim celu są wykorzystywane oraz jakie prawa przysługują użytkownikowi.

Aplikacja **FireFighter Helper** jest narzędziem pomocniczym i edukacyjnym dla strażaków (PSP i OSP). Korzystanie z aplikacji **nie wymaga zakładania konta ani logowania**.

Aplikacja:
- **nie zbiera numerów PESEL**, numerów dokumentów tożsamości ani danych płatniczych,
- **nie wyświetla reklam**,
- **nie korzysta z narzędzi śledzących** (brak trackerów reklamowych, brak profilowania użytkowników),
- **nie sprzedaje ani nie udostępnia danych użytkowników podmiotom trzecim w celach marketingowych**.

---

## 2. Jakie dane przetwarzamy i gdzie są przechowywane

### 2.1. Dane przechowywane wyłącznie lokalnie na urządzeniu

Zdecydowana większość danych użytkownika jest zapisywana wyłącznie w pamięci lokalnej urządzenia (AsyncStorage oraz wewnętrzna pamięć aplikacji) i **nie opuszcza telefonu**:
- preferencje aplikacji (tryb jasny/ciemny, opcja nie wygaszania ekranu podczas akcji),
- ulubione skróty i ich układ na ekranie głównym,
- dane modułu **Kalendarz PSP** (służby, urlopy, wolne służby, notatki, kolory zmian, zdjęcia grafików oraz eksportowane/importowane lokalnie pliki JSON i JPG),
- zapisane postępy nauki w module **Testy KPP**,
- bieżące dane modułu **Zarządzanie powietrzem** (roty, czasy wejścia/wyjścia, ciśnienia),
- pamięć podręczna materiałów offline (obrazy, dokumenty PDF, pobrane mapy hydrantów GeoJSON, kopia Bazy Wiedzy KG),
- **zdjęcia dodawane do Notatki KDR** — zdjęcia są przechowywane **wyłącznie lokalnie na urządzeniu** i nie są wysyłane na żaden serwer.

### 2.2. Opcjonalna synchronizacja Notatki KDR ze Stanowiskiem Kierowania (Firebase)

Jeżeli użytkownik **samodzielnie i dobrowolnie** skonfiguruje w aplikacji **Kod SK** (kod Stanowiska Kierowania) oraz **Kryptonim / nazwę KDR**, treść tekstowa tworzonej **Notatki z akcji KDR** (np. rodzaj zdarzenia, adres, warunki pogodowe, użyty sprzęt, czasy działań, statystyki) jest synchronizowana z bazą **Google Firebase Realtime Database** w celu przekazania informacji operacyjnych do właściwego Stanowiska Kierowania.

- Synchronizacja jest całkowicie opcjonalna — bez wpisania Kodu SK i Kryptonimu wszystkie notatki pozostają wyłącznie na telefonie.
- Do bazy Firebase **nie są wysyłane zdjęcia** ani **numery PESEL**.
- Użytkownik nie powinien wpisywać w polach opisowych notatki wrażliwych danych osobowych osób trzecich (w szczególności numerów PESEL ani danych medycznych identyfikujących konkretną osobę).
- Usunięcie notatki w historii aplikacji powoduje jej usunięcie z urządzenia oraz z bazy Firebase (w trybie offline żądanie usunięcia jest kolejkowane i wykonywane automatycznie po odzyskaniu połączenia z internetem).
- Zmiana kryptonimu KDR przenosi notatki z ostatnich 6 miesięcy pod nowy kryptonim i usuwa stare kopie z Firebase; zmiana kodu SK usuwa notatki z poprzedniego SK zarówno z serwera Firebase, jak i z urządzenia (własne szablony opisu pozostają lokalnie w telefonie).
- Notatki zsynchronizowane z bazą Firebase są **automatycznie usuwane z serwera po upływie 6 miesięcy (180 dni)** od ostatniej aktualizacji.

---

## 3. Uprawnienia urządzenia i cel ich wykorzystania

Aplikacja prosi o uprawnienia systemowe wyłącznie wtedy, gdy są one niezbędne do działania konkretnej funkcji:

1. **Lokalizacja (`ACCESS_FINE_LOCATION`, `ACCESS_COARSE_LOCATION`)** — wykorzystywana wyłącznie w trakcie aktywnego korzystania z aplikacji (nie działa w tle) w celu:
   - wskazania bieżącej pozycji na mapie hydrantów i strefy zagrożenia,
   - automatycznego rozpoznania powiatu (pobranie lokalnych danych hydrantów),
   - pobrania przybliżonego adresu zdarzenia i aktualnych warunków pogodowych (wiatr, temperatura) w Notatce KDR oraz na mapie strefy zagrożenia.
2. **Aparat (`CAMERA`)** — wykorzystywany wyłącznie na żądanie użytkownika do wykonania zdjęcia w Notatce KDR lub zdjęcia grafiku służb w Kalendarzu PSP. Zdjęcia zapisywane są lokalnie na urządzeniu.
3. **Mikrofon i rozpoznawanie mowy (`RECORD_AUDIO`)** — wykorzystywane wyłącznie po kliknięciu przycisku dyktowania w Notatce KDR, aby zamienić mowę na tekst za pomocą wbudowanego mechanizmu rozpoznawania mowy systemu Android/iOS. Aplikacja nie nagrywa i nie przechowuje plików audio.
4. **Powiadomienia, wibracje i blokada wygaszania (`POST_NOTIFICATIONS`, `VIBRATE`, `RECEIVE_BOOT_COMPLETED`, `WAKE_LOCK`)** — wykorzystywane wyłącznie do wyświetlania lokalnych alertów ciśnienia powietrza rot (170 bar / 50 bar) w module Zarządzanie powietrzem oraz opcjonalnego podtrzymania ekranu podczas działań ratowniczych.

---

## 4. Zewnętrzne usługi i dostawcy danych

Podczas korzystania z funkcji wymagających połączenia z internetem aplikacja może wykonywać połączenia techniczne do następujących usług:

- **Google Firebase (Firebase Realtime Database)** — wyłącznie w przypadku włączonej przez użytkownika synchronizacji Notatki KDR ze Stanowiskiem Kierowania.
- **Open-Meteo (`api.open-meteo.com`)** — pobieranie aktualnej temperatury, prędkości i kierunku wiatru dla przekazanych współrzędnych geograficznych.
- **OpenStreetMap / Overpass API / Nominatim / Esri World Imagery** — wyświetlanie mapy, wyszukiwanie hydrantów i zamiana współrzędnych GPS na nazwę powiatu.
- **GitHub / Google Sheets / Google Drive / Render** — pobieranie publicznych materiałów edukacyjnych i operacyjnych (Szybki Pomocnik, Baza Wiedzy KG PSP, paczki hydrantów GeoJSON) oraz sprawdzanie dostępności aktualizacji aplikacji.
- **Serwisy kart ratowniczych (`rescue.euroncap.com`, `kartyratownicze.pl`, opcjonalnie `chatgpt.com`)** — otwierane wyłącznie na wyraźne żądanie użytkownika w celu wyszukania karty ratowniczej pojazdu (przekazywana jest wpisana marka/model lub numer rejestracyjny).

Usługodawcy zewnętrzni przetwarzają ruch sieciowy (m.in. adres IP urządzenia) zgodnie ze swoimi politykami prywatności.

---

## 5. Bezpieczeństwo danych

- Komunikacja sieciowa aplikacji odbywa się z wykorzystaniem szyfrowanego połączenia **HTTPS** (pojedyncze zewnętrzne materiały z zasobów publicznych bez certyfikatu SSL otwierane są bezpośrednio w przeglądarce systemowej na żądanie użytkownika).
- Dane lokalne chronione są mechanizmami bezpieczeństwa systemu operacyjnego Android / iOS.

---

## 6. Okres przechowywania i usuwanie danych

- Dane przechowywane lokalnie na urządzeniu pozostają na nim do momentu ich usunięcia przez użytkownika (np. opcja **Wyczyść pamięć podręczną** w Ustawieniach, usunięcie pojedynczych notatek/zdjęć/wpisów kalendarza lub odinstalowanie aplikacji).
- Dane tekstowe wysłane dobrowolnie do Firebase w ramach Notatki KDR są **automatycznie usuwane z serwera po 6 miesiącach (180 dniach)** od ostatniej aktualizacji. Można je też usunąć wcześniej — bezpośrednio z poziomu historii notatek w aplikacji, przy zmianie kodu SK lub zgłaszając żądanie usunięcia na adres e-mail: **pomocnik.strazaka@gmail.com** (podając Kod SK i Kryptonim KDR).

---

## 7. Prawa użytkownika (RODO)

Użytkownik ma prawo do:
- dostępu do dotyczących go danych przetwarzanych w ramach synchronizacji KDR,
- ich sprostowania lub usunięcia,
- ograniczenia przetwarzania oraz wniesienia sprzeciwu,
- wniesienia skargi do Prezesa Urzędu Ochrony Danych Osobowych (UODO), jeśli uzna, że przetwarzanie narusza przepisy RODO.

W sprawach związanych z ochroną danych prosimy o kontakt: **pomocnik.strazaka@gmail.com**.

---

## 8. Dzieci i osoby niepełnoletnie

Aplikacja jest przeznaczona dla pełnoletnich strażaków i ratowników oraz osób szkolących się w zakresie ochrony przeciwpożarowej. Nie gromadzimy świadomie danych osobowych dzieci poniżej 16 roku życia.

---

## 9. Charakter pomocniczy aplikacji

Informacje, kalkulatory i materiały zawarte w aplikacji **FireFighter Helper** mają wyłącznie charakter pomocniczy oraz szkoleniowy. Podczas rzeczywistych działań ratowniczych wiążące są obowiązujące przepisy prawa, procedury KG PSP, rozkazy Kierującego Działaniem Ratowniczym oraz rzeczywiste wskazania sprzętu pomiarowego.

---

## 10. Zmiany Polityki Prywatności

Niniejsza Polityka Prywatności może być okresowo aktualizowana w związku z rozwojem aplikacji lub zmianą przepisów prawa. Aktualna wersja jest zawsze publikowana pod tym samym adresem URL.
