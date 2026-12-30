import React from 'react';
import {
  Alert,
  Linking,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../contexts/ThemeContext';

export const PRIVACY_POLICY_URL =
  'https://fcraptor.github.io/FireFighterHelper-1.2/privacy-policy.html';

interface PrivacySection {
  title: string;
  body: string;
  bullets?: string[];
}

const PRIVACY_SECTIONS: PrivacySection[] = [
  {
    title: '1. Informacje ogólne',
    body: 'Aplikacja FireFighter Helper (com.firefighter.helper) jest narzędziem pomocniczym i edukacyjnym dla strażaków PSP i OSP. Korzystanie z aplikacji nie wymaga rejestracji ani zakładania konta.',
    bullets: [
      'Nie zbieramy numerów PESEL, numerów dokumentów tożsamości ani danych płatniczych.',
      'Aplikacja nie wyświetla reklam i nie używa trackerów reklamowych ani profilowania.',
      'Nie sprzedajemy i nie udostępniamy danych użytkowników w celach marketingowych.',
    ],
  },
  {
    title: '2. Dane przechowywane wyłącznie lokalnie',
    body: 'Zdecydowana większość danych jest zapisywana wyłącznie w pamięci urządzenia i nie opuszcza telefonu:',
    bullets: [
      'ustawienia aplikacji (motyw jasny/ciemny, blokada wygaszania ekranu podczas akcji),',
      'ulubione skróty i ich układ na ekranie głównym,',
      'Kalendarz PSP (służby, urlopy, notatki, kolory zmian, zdjęcia grafików, lokalne kopie JSON/JPG),',
      'postępy nauki w module Testy KPP oraz stan modułu Zarządzanie powietrzem,',
      'pamięć podręczna materiałów offline (obrazy, PDF, hydranty GeoJSON, Baza Wiedzy KG),',
      'zdjęcia w Notatce KDR — zawsze pozostają wyłącznie lokalnie na urządzeniu i nie są wysyłane na żaden serwer.',
    ],
  },
  {
    title: '3. Opcjonalna synchronizacja Notatki KDR (Firebase)',
    body: 'Wyłącznie po dobrowolnym wpisaniu przez użytkownika Kodu SK oraz Kryptonimu KDR treść tekstowa Notatki z akcji KDR jest synchronizowana z Google Firebase Realtime Database w celu przekazania informacji do Stanowiska Kierowania.',
    bullets: [
      'Bez wpisania Kodu SK i Kryptonimu żadna notatka nie opuszcza urządzenia.',
      'Do Firebase nie są wysyłane zdjęcia ani numery PESEL.',
      'W polach opisowych nie należy wpisywać danych osobowych osób trzecich (np. PESEL).',
      'Usunięcie notatki w historii aplikacji usuwa wpis lokalnie i z Firebase (w trybie offline usunięcie wykona się po odzyskaniu sieci).',
      'Zmiana kryptonimu KDR przenosi notatki (z ostatnich 6 mies.) i usuwa stare kopie z Firebase; zmiana kodu SK usuwa kopie notatek poprzedniego SK z serwera Firebase, zachowując je lokalnie w telefonie bez automatycznego wysyłania do nowego SK.',
      'Opcja „Otwórz na PC” udostępnia wybraną pojedynczą notatkę pod jednorazowym 6-cyfrowym kodem ważnym maksymalnie 2 godziny (z możliwością wcześniejszego zakończenia).',
      'Notatki w bazie Firebase są automatycznie usuwane z serwera po 6 miesiącach (180 dniach) od ostatniej aktualizacji.',
    ],
  },
  {
    title: '4. Uprawnienia urządzenia',
    body: 'Aplikacja korzysta z uprawnień wyłącznie wtedy, gdy używasz danej funkcji:',
    bullets: [
      'Lokalizacja (GPS) — wyłącznie podczas używania aplikacji (nie w tle): mapa hydrantów i strefy zagrożenia, rozpoznanie powiatu, adres i pogoda w Notatce KDR.',
      'Aparat — wykonywanie zdjęć do Notatki KDR oraz grafików w Kalendarzu PSP (zapis lokalny).',
      'Mikrofon i rozpoznawanie mowy — dyktowanie treści Notatki KDR przez mechanizm systemowy Android/iOS (bez zapisywania nagrań audio).',
      'Powiadomienia i wibracje — lokalne alerty ciśnienia rot (170 bar / 50 bar) w Zarządzaniu powietrzem.',
    ],
  },
  {
    title: '5. Zewnętrzne usługi sieciowe',
    body: 'Funkcje online wykonują wyłącznie niezbędne połączenia techniczne (HTTPS):',
    bullets: [
      'Google Firebase Realtime Database — opcjonalna synchronizacja tekstowej Notatki KDR,',
      'Open-Meteo — aktualna pogoda i kierunek wiatru dla podanych współrzędnych GPS,',
      'OpenStreetMap / Overpass API / Nominatim / Esri — podkłady mapowe, hydranty i geokodowanie,',
      'GitHub / Google Sheets / Google Drive / Render — publiczne materiały (Szybki Pomocnik, Baza Wiedzy KG, paczki hydrantów, sprawdzanie wersji),',
      'rescue.euroncap.com, kartyratownicze.pl (opcjonalnie chatgpt.com) — otwierane wyłącznie na żądanie użytkownika w module Karty ratownicze.',
    ],
  },
  {
    title: '6. Usuwanie danych i prawa użytkownika (RODO)',
    body: 'Wszystkie dane lokalne możesz usunąć w Ustawieniach lub odinstalowując aplikację. Dane z opcjonalnej synchronizacji KDR są automatycznie usuwane z serwera Firebase po 6 miesiącach (180 dniach) i można je też usunąć wcześniej w aplikacji lub pisząc na: pomocnik.strazaka@gmail.com (podając Kod SK i Kryptonim KDR). Przysługuje Ci również prawo skargi do Prezesa UODO.',
  },
  {
    title: '7. Charakter pomocniczy',
    body: 'Materiały, procedury i kalkulatory w aplikacji mają charakter pomocniczy i edukacyjny. Podczas działań ratowniczych wiążące są obowiązujące przepisy prawa, procedury KG PSP, rozkazy KDR oraz rzeczywiste wskazania sprzętu pomiarowego.',
  },
];

interface PrivacyPolicyModalProps {
  visible: boolean;
  onClose: () => void;
}

export const PrivacyPolicyModal: React.FC<PrivacyPolicyModalProps> = ({ visible, onClose }) => {
  const { colors, theme } = useTheme();
  const isDark = theme === 'dark';

  const handleOpenWeb = async () => {
    try {
      await Linking.openURL(PRIVACY_POLICY_URL);
    } catch {
      Alert.alert(
        'Polityka prywatności',
        `Nie udało się otworzyć przeglądarki. Adres strony:\n\n${PRIVACY_POLICY_URL}`,
      );
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      onRequestClose={onClose}
      presentationStyle="fullScreen"
    >
      <SafeAreaView
        style={[styles.container, { backgroundColor: colors.background }]}
        edges={['top', 'bottom', 'left', 'right']}
      >
        <View style={[styles.header, { backgroundColor: colors.primary }]}>
          <Ionicons name="shield-checkmark" size={24} color="#FFFFFF" />
          <Text style={styles.headerTitle} numberOfLines={1}>
            Polityka prywatności
          </Text>
          <TouchableOpacity
            onPress={onClose}
            hitSlop={10}
            style={styles.closeBtn}
            accessibilityRole="button"
            accessibilityLabel="Zamknij politykę prywatności"
          >
            <Ionicons name="close" size={26} color="#FFFFFF" />
          </TouchableOpacity>
        </View>

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator
        >
          <View
            style={[
              styles.summaryBanner,
              {
                backgroundColor: isDark ? 'rgba(200, 16, 46, 0.16)' : '#FDECEF',
                borderColor: colors.primary,
              },
            ]}
          >
            <Text style={[styles.summaryTitle, { color: colors.text }]}>
              FireFighter Helper — najważniejsze zasady
            </Text>
            <Text style={[styles.summaryText, { color: colors.textSecondary }]}>
              Brak konta, brak reklam, brak trackerów i brak zbierania numerów PESEL. Zdjęcia z akcji
              i Kalendarz PSP pozostają wyłącznie na Twoim urządzeniu.
            </Text>
            <Text style={[styles.metaText, { color: colors.textSecondary }]}>
              Aktualizacja: 27.12.2026 • Kontakt: pomocnik.strazaka@gmail.com
            </Text>
          </View>

          {PRIVACY_SECTIONS.map((section) => (
            <View
              key={section.title}
              style={[
                styles.sectionCard,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.sectionTitle, { color: colors.text }]}>{section.title}</Text>
              <Text style={[styles.sectionBody, { color: colors.textSecondary }]}>
                {section.body}
              </Text>
              {section.bullets ? (
                <View style={styles.bulletList}>
                  {section.bullets.map((bullet, idx) => (
                    <View key={idx} style={styles.bulletRow}>
                      <Text style={[styles.bulletDot, { color: colors.primary }]}>•</Text>
                      <Text style={[styles.bulletText, { color: colors.text }]}>{bullet}</Text>
                    </View>
                  ))}
                </View>
              ) : null}
            </View>
          ))}
        </ScrollView>

        <View
          style={[
            styles.footer,
            { backgroundColor: colors.card, borderTopColor: colors.border },
          ]}
        >
          <TouchableOpacity
            onPress={handleOpenWeb}
            style={[
              styles.footerBtn,
              styles.secondaryBtn,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Ionicons name="open-outline" size={18} color={colors.text} />
            <Text style={[styles.footerBtnText, { color: colors.text }]}>Wersja WWW</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={onClose}
            style={[styles.footerBtn, { backgroundColor: colors.primary }]}
          >
            <Text style={[styles.footerBtnText, { color: '#FFFFFF' }]}>Zamknij</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 10,
  },
  headerTitle: {
    flex: 1,
    fontSize: 19,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  closeBtn: {
    padding: 4,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    gap: 12,
    paddingBottom: 24,
  },
  summaryBanner: {
    borderRadius: 12,
    borderLeftWidth: 4,
    padding: 14,
    gap: 6,
  },
  summaryTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  summaryText: {
    fontSize: 13,
    lineHeight: 19,
  },
  metaText: {
    fontSize: 12,
    marginTop: 2,
  },
  sectionCard: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 14,
    gap: 8,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  sectionBody: {
    fontSize: 13,
    lineHeight: 20,
  },
  bulletList: {
    gap: 6,
    marginTop: 2,
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  bulletDot: {
    fontSize: 15,
    lineHeight: 19,
    fontWeight: '700',
  },
  bulletText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 19,
  },
  footer: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: 1,
  },
  footerBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 46,
    borderRadius: 12,
  },
  secondaryBtn: {
    borderWidth: 1,
  },
  footerBtnText: {
    fontSize: 15,
    fontWeight: '700',
  },
});
