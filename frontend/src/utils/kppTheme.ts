import { colors as appColorMap } from '../contexts/ThemeContext';
import { ThemeMode } from '../types';

export interface KppPalette {
  isDark: boolean;
  headerBg: string;
  headerText: string;
  headerSubtleBg: string;
  background: string;
  surface: string;
  card: string;
  text: string;
  textSecondary: string;
  border: string;
  primary: string;
  biuroAccent: string;

  // Neutral option card
  optionBg: string;
  optionBorder: string;
  optionText: string;
  optionBadgeBg: string;
  optionBadgeText: string;

  // Correct answer state (green)
  correctBg: string;
  correctBorder: string;
  correctText: string;
  correctBadgeBg: string;
  correctBadgeText: string;

  // Wrong answer state (red)
  wrongBg: string;
  wrongBorder: string;
  wrongText: string;
  wrongBadgeBg: string;
  wrongBadgeText: string;

  // Exam simulator selected state (blue)
  selectedBg: string;
  selectedBorder: string;
  selectedText: string;
  selectedBadgeBg: string;
  selectedBadgeText: string;

  // Counters & banners
  counterGreenBg: string;
  counterGreenBorder: string;
  counterGreenText: string;
  counterRedBg: string;
  counterRedBorder: string;
  counterRedText: string;
  wrongBannerBg: string;
  wrongBannerBorder: string;
  wrongBannerText: string;

  // Image container (always crisp white for white-background PNGs)
  imageContainerBg: string;
  imageContainerBorder: string;

  // Bottom bar, modals & inputs
  bottomBarBg: string;
  bottomBarBorder: string;
  navBtnBg: string;
  navBtnText: string;
  navBtnDisabledBg: string;
  navBtnDisabledText: string;
  modalOverlay: string;
  inputBg: string;
  inputBorder: string;
  inputPlaceholder: string;
}

export function getKppPalette(
  theme: ThemeMode,
  baseColors: typeof appColorMap.light,
): KppPalette {
  const isDark = theme === 'dark';

  if (isDark) {
    return {
      isDark: true,
      headerBg: '#1565C0',
      headerText: '#FFFFFF',
      headerSubtleBg: 'rgba(255, 255, 255, 0.16)',
      background: baseColors.background,
      surface: baseColors.surface,
      card: baseColors.card,
      text: baseColors.text,
      textSecondary: baseColors.textSecondary,
      border: baseColors.border,
      primary: baseColors.primary,
      biuroAccent: '#42A5F5',

      optionBg: '#23272E',
      optionBorder: '#3C434F',
      optionText: '#F5F7FA',
      optionBadgeBg: '#323842',
      optionBadgeText: '#E2E8F0',

      correctBg: '#12351C',
      correctBorder: '#4CAF50',
      correctText: '#D7F9DD',
      correctBadgeBg: '#2E7D32',
      correctBadgeText: '#FFFFFF',

      wrongBg: '#3F1418',
      wrongBorder: '#EF5350',
      wrongText: '#FFD6DA',
      wrongBadgeBg: '#C62828',
      wrongBadgeText: '#FFFFFF',

      selectedBg: '#102C49',
      selectedBorder: '#42A5F5',
      selectedText: '#D6EBFF',
      selectedBadgeBg: '#1976D2',
      selectedBadgeText: '#FFFFFF',

      counterGreenBg: '#164522',
      counterGreenBorder: '#4CAF50',
      counterGreenText: '#A5F3B7',
      counterRedBg: '#4C171C',
      counterRedBorder: '#EF5350',
      counterRedText: '#FFCDD2',
      wrongBannerBg: '#3B181B',
      wrongBannerBorder: '#EF5350',
      wrongBannerText: '#FFD6DA',

      imageContainerBg: '#FFFFFF',
      imageContainerBorder: '#4A5568',

      bottomBarBg: '#1B1E24',
      bottomBarBorder: '#343A46',
      navBtnBg: '#1976D2',
      navBtnText: '#FFFFFF',
      navBtnDisabledBg: '#2C313A',
      navBtnDisabledText: '#6F7785',
      modalOverlay: 'rgba(0, 0, 0, 0.72)',
      inputBg: '#1C2026',
      inputBorder: '#4A5260',
      inputPlaceholder: '#8D96A5',
    };
  }

  return {
    isDark: false,
    headerBg: '#1565C0',
    headerText: '#FFFFFF',
    headerSubtleBg: 'rgba(255, 255, 255, 0.18)',
    background: baseColors.surface,
    surface: baseColors.surface,
    card: baseColors.card,
    text: baseColors.text,
    textSecondary: baseColors.textSecondary,
    border: baseColors.border,
    primary: baseColors.primary,
    biuroAccent: '#1565C0',

    optionBg: '#FFFFFF',
    optionBorder: '#D5DCE4',
    optionText: '#1A1F26',
    optionBadgeBg: '#EEF2F7',
    optionBadgeText: '#2D3748',

    correctBg: '#E6F6EA',
    correctBorder: '#2E7D32',
    correctText: '#144D1B',
    correctBadgeBg: '#2E7D32',
    correctBadgeText: '#FFFFFF',

    wrongBg: '#FDECEC',
    wrongBorder: '#C62828',
    wrongText: '#8E1515',
    wrongBadgeBg: '#C62828',
    wrongBadgeText: '#FFFFFF',

    selectedBg: '#E3F2FD',
    selectedBorder: '#1565C0',
    selectedText: '#0D3C75',
    selectedBadgeBg: '#1565C0',
    selectedBadgeText: '#FFFFFF',

    counterGreenBg: '#E8F5E9',
    counterGreenBorder: '#2E7D32',
    counterGreenText: '#1B5E20',
    counterRedBg: '#FFEBEE',
    counterRedBorder: '#C62828',
    counterRedText: '#B71C1C',
    wrongBannerBg: '#FFEBEE',
    wrongBannerBorder: '#E57373',
    wrongBannerText: '#9B1C1C',

    imageContainerBg: '#FFFFFF',
    imageContainerBorder: '#D5DCE4',

    bottomBarBg: '#FFFFFF',
    bottomBarBorder: '#E0E6ED',
    navBtnBg: '#1565C0',
    navBtnText: '#FFFFFF',
    navBtnDisabledBg: '#E5E9F0',
    navBtnDisabledText: '#9AA5B4',
    modalOverlay: 'rgba(0, 0, 0, 0.52)',
    inputBg: '#F8FAFC',
    inputBorder: '#CBD5E1',
    inputPlaceholder: '#7B8794',
  };
}
