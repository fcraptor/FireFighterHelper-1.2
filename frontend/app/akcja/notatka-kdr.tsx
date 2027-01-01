import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  ActivityIndicator,
  AppState,
  Keyboard,
  Platform,
  Modal,
  Pressable,
  Image,
} from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import { Stack, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import * as ImagePicker from 'expo-image-picker';
import { ExpoSpeechRecognitionModule, useSpeechRecognitionEvent } from 'expo-speech-recognition';
import { useTheme } from '../../src/contexts/ThemeContext';
import { useActionKeepAwake } from '../../src/services/keepAwakeSettings';
import { useKeyboardScroll } from '../../src/hooks/useKeyboardScroll';
import {
  ActionTimeKey,
  createEmptyCommanderEntry,
  createEmptyKdrNote,
  getNoteCommanders,
  KdrCommanderEntry,
  KdrCrewInfo,
  KdrNote,
  KdrObjectDimensions,
  KdrVictimEntry,
} from '../../src/types/kdr';
import {
  SWD_DZIALANIA,
  SWD_JOP_UNITS,
  SWD_MIEJSCA,
  SWD_PODRODZAJE_MZ,
  SWD_POZOSTALE_PODMIOTY,
  SWD_RODZAJ_BUDYNKU,
  SWD_SPRZET,
  SWD_ZRODLA_WODY,
  SwdAccidentRowKey,
} from '../../src/data/kdrSwdData';
import { kdrParserConfig } from '../../src/config/kdrParserConfig';
import { parseKdrDictation } from '../../src/utils/kdrParser';
import { exportKdrNote } from '../../src/utils/kdrExport';
import { deleteLocalPhoto, resolvePhotoDisplayUri, savePhotoToDisk } from '../../src/utils/localPhotoStorage';
import { fetchWithTimeout } from '../../src/utils/networkTimeout';
import {
  ApplySkConfigChangeResult,
  createIncidentId,
  createOrUpdateKdrPcShare,
  formatKdrShareCode,
  getActiveKdrPcShare,
  IncidentSyncStatus,
  isKdrPcShareActive,
  isSkConfigComplete,
  KdrPcShareSession,
  loadSkConnectionConfig,
  loadStoredIncidents,
  normalizeKdrNote,
  revokeKdrPcShare,
  saveStoredIncident,
  SkConfigChangeAnalysis,
  SkConnectionConfig,
  StoredIncident,
  syncActiveKdrPcShareIfPresent,
  syncIncidentToSk,
  syncPendingIncidents,
  updateKdrPresence,
} from '../../src/services/kdrSyncService';
import {
  AccidentsTable,
  CollapsibleSection,
  NumberedChecklist,
  UnitCounterRows,
  VictimsListEditor,
  WaterSourcesEditor,
} from '../../src/components/kdr/KdrSwdFormControls';
import { KdrTemplatesModal } from '../../src/components/kdr/KdrTemplatesModal';
import { KdrPcShareModal } from '../../src/components/kdr/KdrPcShareModal';
import { SkConnectionModal } from '../../src/components/kdr/SkConnectionModal';
import { KdrCrewDatabaseModal } from '../../src/components/kdr/KdrCrewDatabaseModal';
import { KdrCrewPickerModal } from '../../src/components/kdr/KdrCrewPickerModal';
import { loadCrewDatabase } from '../../src/services/kdrCrewDatabaseStorage';
import {
  appendRescuersCommaSeparated,
  KdrCrewMember,
  KdrCrewRole,
} from '../../src/utils/kdrCrewHelpers';

const ACTION_TIME_BUTTONS: { key: ActionTimeKey; label: string; color: string }[] = [
  { key: 'wyjazd', label: 'Wyjazd', color: '#616161' },
  { key: 'naMiejscu', label: 'Na miejscu', color: '#1565C0' },
  { key: 'lokalizacja', label: 'Lokalizacja', color: '#6A1B9A' },
  { key: 'zakonczenie', label: 'Zakończenie', color: '#2E7D32' },
  { key: 'baza', label: 'Baza', color: '#616161' },
];

const HOURS_LIST = Array.from({ length: 24 }, (_, i) => i);
const MINUTES_LIST = Array.from({ length: 60 }, (_, i) => i);

const formatTimeHm = (date: Date): string =>
  `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;

const formatTimeInputHm = (raw: string, prev: string): string => {
  const digits = String(raw || '').replace(/\D/g, '').slice(0, 4);
  const isDeleting = raw.length < prev.length;

  if (digits.length === 0) return '';
  if (digits.length === 1) return digits;
  if (digits.length === 2) {
    if (isDeleting && prev.endsWith(':')) {
      return digits.slice(0, 1);
    }
    return isDeleting ? digits : `${digits}:`;
  }
  return `${digits.slice(0, 2)}:${digits.slice(2, 4)}`;
};

const formatDatePl = (date: Date): string =>
  `${String(date.getDate()).padStart(2, '0')}.${String(date.getMonth() + 1).padStart(2, '0')}.${date.getFullYear()}`;

const formatWindDirection = (degrees?: number): string => {
  if (typeof degrees !== 'number' || !Number.isFinite(degrees)) return '';
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  const index = Math.round((((degrees % 360) + 360) % 360) / 45) % 8;
  return dirs[index];
};

const formatWmoWeatherCondition = (code?: number, isDay?: number): string => {
  if (typeof code !== 'number' || !Number.isFinite(code)) return '';
  switch (code) {
    case 0:
      return isDay === 0 ? 'Bezchmurnie' : 'Słonecznie';
    case 1:
      return isDay === 0 ? 'Przeważnie bezchmurnie' : 'Przeważnie słonecznie';
    case 2:
      return 'Częściowe zachmurzenie';
    case 3:
      return 'Pochmurno';
    case 45:
    case 48:
      return 'Mgła';
    case 51:
    case 53:
    case 55:
      return 'Mżawka';
    case 56:
    case 57:
      return 'Marznąca mżawka';
    case 61:
      return 'Słaby deszcz';
    case 63:
      return 'Deszcz';
    case 65:
      return 'Silny deszcz';
    case 66:
    case 67:
      return 'Marznący deszcz';
    case 71:
      return 'Słaby śnieg';
    case 73:
      return 'Opady śniegu';
    case 75:
      return 'Silne opady śniegu';
    case 77:
      return 'Śnieg ziarnisty';
    case 80:
    case 81:
    case 82:
      return 'Przelotny deszcz';
    case 85:
    case 86:
      return 'Przelotny śnieg';
    case 95:
      return 'Burza';
    case 96:
    case 99:
      return 'Burza z gradem';
    default:
      return '';
  }
};

const parseTimeHm = (value?: string): { hour: number; minute: number } => {
  if (value) {
    const match = value.match(/^(\d{1,2}):(\d{2})$/);
    if (match) {
      const hour = Math.min(23, Math.max(0, Number(match[1])));
      const minute = Math.min(59, Math.max(0, Number(match[2])));
      return { hour, minute };
    }
  }
  const now = new Date();
  return { hour: now.getHours(), minute: now.getMinutes() };
};

type DictationTarget =
  | { kind: 'note'; field: keyof KdrNote; label: string }
  | { kind: 'crew'; field: keyof KdrCrewInfo; label: string }
  | { kind: 'commander'; index: number; label: string };

interface TextSelectionRange {
  start: number;
  end: number;
}

const DEFAULT_DICTATION_TARGET: DictationTarget = {
  kind: 'note',
  field: 'notatkaGlosowa',
  label: 'Notatka głosowa',
};

const insertTextAtSelection = (
  existing: string,
  snippet: string,
  selection: TextSelectionRange | null,
): { text: string; nextCursor: number } => {
  const cleanSnippet = snippet.trim();
  if (!cleanSnippet) {
    const pos = selection ? Math.min(existing.length, Math.max(0, selection.end)) : existing.length;
    return { text: existing, nextCursor: pos };
  }

  const start = selection
    ? Math.min(existing.length, Math.max(0, selection.start))
    : existing.length;
  const end = selection
    ? Math.min(existing.length, Math.max(start, selection.end))
    : existing.length;

  const before = existing.slice(0, start);
  const after = existing.slice(end);

  const needsLeadingSpace = before.length > 0 && !/\s$/.test(before);
  const needsTrailingSpace = after.length > 0 && !/^\s/.test(after);

  const inserted = `${needsLeadingSpace ? ' ' : ''}${cleanSnippet}${needsTrailingSpace ? ' ' : ''}`;
  const nextText = `${before}${inserted}${after}`;
  const nextCursor = before.length + (needsLeadingSpace ? 1 : 0) + cleanSnippet.length;

  return { text: nextText, nextCursor };
};

const KdrFormContext = React.createContext<{
  note: KdrNote;
  setField: (field: keyof KdrNote, value: any) => void;
  registerDictationFocus: (target: DictationTarget, currentText: string) => void;
  updateDictationSelection: (targetKey: string, selection: TextSelectionRange) => void;
} | null>(null);

const Card = ({
  title,
  children,
  separated = false,
  headerRight,
}: {
  title: string;
  children: React.ReactNode;
  separated?: boolean;
  headerRight?: React.ReactNode;
}) => {
  const { colors } = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: separated ? colors.primary : colors.border }]}>
      {headerRight ? (
        <View style={styles.cardHeaderRow}>
          <Text style={[styles.cardTitle, styles.cardTitleInRow, { color: colors.text }]}>{title}</Text>
          {headerRight}
        </View>
      ) : (
        <Text style={[styles.cardTitle, { color: colors.text }]}>{title}</Text>
      )}
      {children}
    </View>
  );
};

const Field = ({
  label,
  field,
  dictationLabel,
  multiline = false,
  autoGrow = false,
  keyboardType,
  compactLabel = false,
  wideInput = false,
  noBottomMargin = false,
  placeholder,
}: {
  label?: string;
  field: keyof KdrNote;
  dictationLabel?: string;
  multiline?: boolean;
  autoGrow?: boolean;
  keyboardType?: 'numeric';
  compactLabel?: boolean;
  wideInput?: boolean;
  noBottomMargin?: boolean;
  placeholder?: string;
}) => {
  const { colors } = useTheme();
  const form = React.useContext(KdrFormContext);
  if (!form) return null;

  const currentValue = String(form.note[field] ?? '');
  const borderColor = form.note.manuallyEdited[field] ? colors.primary : colors.border;
  const targetKey = `note:${String(field)}`;
  const targetLabel = dictationLabel || label || String(field);

  const handleFocus = () => {
    if (keyboardType === 'numeric') return;
    form.registerDictationFocus({ kind: 'note', field, label: targetLabel }, currentValue);
  };

  const handleSelectionChange = (e: any) => {
    if (keyboardType === 'numeric') return;
    const sel = e?.nativeEvent?.selection;
    if (sel && typeof sel.start === 'number' && typeof sel.end === 'number') {
      form.updateDictationSelection(targetKey, { start: sel.start, end: sel.end });
    }
  };

  if (autoGrow) {
    return (
      <View style={[styles.fieldWrap, noBottomMargin && styles.noBottomMargin]}>
        {label ? <Text style={[styles.label, { color: colors.textSecondary }]}>{label}</Text> : null}
        <TextInput
          value={currentValue}
          onChangeText={(value) => form.setField(field, value)}
          onFocus={handleFocus}
          onSelectionChange={handleSelectionChange}
          placeholder={placeholder ?? label ?? 'Wpisz...'}
          placeholderTextColor={colors.textSecondary}
          multiline
          keyboardType={keyboardType}
          style={[
            styles.autoGrowInput,
            { color: colors.text, backgroundColor: colors.background, borderColor },
          ]}
        />
      </View>
    );
  }

  if (multiline) {
    return (
      <View style={[styles.fieldWrap, noBottomMargin && styles.noBottomMargin]}>
        {label ? <Text style={[styles.label, { color: colors.textSecondary }]}>{label}</Text> : null}
        <TextInput
          value={currentValue}
          onChangeText={(value) => form.setField(field, value)}
          onFocus={handleFocus}
          onSelectionChange={handleSelectionChange}
          placeholder={placeholder ?? label ?? 'Wpisz...'}
          placeholderTextColor={colors.textSecondary}
          multiline
          keyboardType={keyboardType}
          style={[styles.input, styles.textArea, { color: colors.text, backgroundColor: colors.background, borderColor }]}
        />
      </View>
    );
  }

  const isNumeric = keyboardType === 'numeric';

  if (!label) {
    return (
      <View style={[styles.fieldWrap, noBottomMargin && styles.noBottomMargin]}>
        <TextInput
          value={currentValue}
          onChangeText={(value) => form.setField(field, value)}
          onFocus={handleFocus}
          onSelectionChange={handleSelectionChange}
          placeholder={placeholder ?? (isNumeric ? '0' : 'Wpisz...')}
          placeholderTextColor={colors.textSecondary}
          keyboardType={keyboardType}
          style={[
            styles.inlineInput,
            { color: colors.text, backgroundColor: colors.background, borderColor },
          ]}
        />
      </View>
    );
  }

  return (
    <View style={[styles.inlineFieldWrap, noBottomMargin && styles.noBottomMargin]}>
      <Text
        style={[
          styles.inlineLabel,
          compactLabel
            ? styles.inlineLabelCompact
            : wideInput
              ? styles.inlineLabelWide
              : isNumeric
                ? styles.inlineLabelNumeric
                : styles.inlineLabelText,
          { color: colors.textSecondary },
        ]}
      >
        {label}
      </Text>
      <TextInput
        value={currentValue}
        onChangeText={(value) => form.setField(field, value)}
        onFocus={handleFocus}
        onSelectionChange={handleSelectionChange}
        placeholder={placeholder ?? (isNumeric ? '0' : 'Wpisz...')}
        placeholderTextColor={colors.textSecondary}
        keyboardType={keyboardType}
        style={[
          styles.inlineInput,
          isNumeric ? styles.inlineInputNumeric : styles.inlineInputText,
          { color: colors.text, backgroundColor: colors.background, borderColor },
        ]}
      />
    </View>
  );
};

const NumericStepperField = ({
  label,
  field,
  step = 1,
  decimals,
  placeholder = '0',
  onAfterChange,
}: {
  label: string;
  field: keyof KdrNote;
  step?: number;
  decimals?: number;
  placeholder?: string;
  onAfterChange?: (nextVal: string) => void;
}) => {
  const { colors } = useTheme();
  const form = React.useContext(KdrFormContext);
  if (!form) return null;

  const rawValue = String(form.note[field] ?? '');
  const borderColor = form.note.manuallyEdited[field] ? colors.primary : colors.border;

  const commit = (next: string) => {
    form.setField(field, next);
    if (onAfterChange) onAfterChange(next);
  };

  const adjustValue = (delta: number) => {
    const match = rawValue.replace(',', '.').match(/-?\d+(?:\.\d+)?/);
    const currentNum = match ? Number(match[0]) : 0;
    const base = Number.isFinite(currentNum) ? currentNum : 0;
    const nextNum = Math.max(0, Math.round((base + delta) * 1000) / 1000);
    const formatted =
      typeof decimals === 'number'
        ? nextNum.toFixed(decimals).replace('.', ',')
        : String(Math.round(nextNum * 100) / 100);
    commit(formatted);
  };

  return (
    <View style={styles.inlineFieldWrap}>
      <Text style={[styles.inlineLabel, styles.inlineLabelNumeric, { color: colors.textSecondary }]}>
        {label}
      </Text>
      <View style={styles.fieldStepperRow}>
        <TouchableOpacity
          onPress={() => adjustValue(-step)}
          style={[styles.stepperButton, { borderColor: colors.border, backgroundColor: colors.background }]}
        >
          <Ionicons name="remove" size={16} color={colors.text} />
        </TouchableOpacity>
        <TextInput
          value={rawValue}
          onChangeText={commit}
          placeholder={placeholder}
          placeholderTextColor={colors.textSecondary}
          keyboardType="numeric"
          style={[
            styles.stepperInput,
            typeof decimals === 'number' && styles.stepperInputWide,
            { color: colors.text, backgroundColor: colors.background, borderColor },
          ]}
        />
        <TouchableOpacity
          onPress={() => adjustValue(step)}
          style={[styles.stepperButton, { borderColor: colors.primary, backgroundColor: colors.primary }]}
        >
          <Ionicons name="add" size={16} color="#FFFFFF" />
        </TouchableOpacity>
      </View>
    </View>
  );
};

const DIMENSION_FIELDS: { key: keyof KdrObjectDimensions; label: string }[] = [
  { key: 'dl', label: 'dł.' },
  { key: 'szer', label: 'szer.' },
  { key: 'wys', label: 'wys.' },
];

const parseLegacyDimensions = (raw?: string): KdrObjectDimensions => {
  if (!raw) return {};
  const matches = raw.replace(/,/g, '.').match(/\d+(?:\.\d+)?/g);
  if (!matches || matches.length === 0) return {};
  return {
    dl: matches[0] || '',
    szer: matches[1] || '',
    wys: matches[2] || '',
  };
};

const formatDimensionsSummary = (dims: KdrObjectDimensions): string => {
  const parts = [
    dims.dl ? `dł. ${dims.dl}` : '',
    dims.szer ? `szer. ${dims.szer}` : '',
    dims.wys ? `wys. ${dims.wys}` : '',
  ].filter(Boolean);
  return parts.length > 0 ? `${parts.join(' × ')} m` : '';
};

const ObjectDimensionsField = ({
  dims,
  manuallyEdited,
  onChangeDim,
}: {
  dims: KdrObjectDimensions;
  manuallyEdited?: boolean;
  onChangeDim: (key: keyof KdrObjectDimensions, value: string) => void;
}) => {
  const { colors } = useTheme();
  const borderColor = manuallyEdited ? colors.primary : colors.border;

  const adjustDim = (key: keyof KdrObjectDimensions, delta: number) => {
    const raw = String(dims[key] ?? '');
    const match = raw.replace(',', '.').match(/-?\d+(?:\.\d+)?/);
    const currentNum = match ? Number(match[0]) : 0;
    const base = Number.isFinite(currentNum) ? currentNum : 0;
    const next = Math.max(0, Math.round((base + delta) * 100) / 100);
    onChangeDim(key, String(next));
  };

  return (
    <View style={styles.dimsWrap}>
      <View style={styles.dimsRow}>
        {DIMENSION_FIELDS.map((item) => (
          <View key={item.key} style={styles.dimCol}>
            <Text style={[styles.dimColLabel, { color: colors.textSecondary }]}>{item.label} (m)</Text>
            <View style={styles.dimStepperRow}>
              <TouchableOpacity
                onPress={() => adjustDim(item.key, -1)}
                style={[styles.dimStepperBtn, { borderColor: colors.border, backgroundColor: colors.background }]}
              >
                <Ionicons name="remove" size={14} color={colors.text} />
              </TouchableOpacity>
              <TextInput
                value={String(dims[item.key] ?? '')}
                onChangeText={(value) => onChangeDim(item.key, value)}
                placeholder="0"
                placeholderTextColor={colors.textSecondary}
                keyboardType="numeric"
                style={[
                  styles.dimStepperInput,
                  { color: colors.text, backgroundColor: colors.background, borderColor },
                ]}
              />
              <TouchableOpacity
                onPress={() => adjustDim(item.key, 1)}
                style={[styles.dimStepperBtn, { borderColor: colors.primary, backgroundColor: colors.primary }]}
              >
                <Ionicons name="add" size={14} color="#FFFFFF" />
              </TouchableOpacity>
            </View>
          </View>
        ))}
      </View>
    </View>
  );
};

const Chips = ({ values, selected, onToggle }: { values: readonly string[]; selected: string[]; onToggle: (value: string) => void }) => {
  const { colors } = useTheme();
  return (
    <View style={styles.chips}>
      {values.map((value) => {
        const active = selected.includes(value);
        return (
          <TouchableOpacity
            key={value}
            onPress={() => onToggle(value)}
            style={[
              styles.chip,
              {
                borderColor: active ? colors.primary : colors.border,
                backgroundColor: active ? colors.primary : colors.background,
              },
            ]}
          >
            <Text style={[styles.chipText, { color: active ? '#fff' : colors.text }]}>{value}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
};

const SubSectionBox = ({ title, children }: { title: string; children: React.ReactNode }) => {
  const { colors } = useTheme();
  return (
    <View style={[styles.categoryBox, { backgroundColor: colors.background, borderColor: colors.border }]}>
      <Text style={[styles.categoryTitle, { color: colors.text }]}>{title}</Text>
      {children}
    </View>
  );
};

const hasMeaningfulNoteContent = (n: KdrNote): boolean => {
  if (n.manuallyEdited && Object.keys(n.manuallyEdited).length > 0) return true;
  if (
    n.notatkaGlosowa?.trim() ||
    n.opis?.trim() ||
    n.adres?.trim() ||
    n.pogoda?.trim() ||
    n.obiekt?.trim() ||
    n.wlasciciel?.trim() ||
    n.kierowalDzialaniami?.trim() ||
    (n.kierujacyDzialaniami || []).some((c) => c.name?.trim() || c.fromTime?.trim()) ||
    n.przybyliNaMiejsce?.trim() ||
    n.ulegloZniszczeniu?.trim() ||
    n.przekazanieMiejsca?.trim() ||
    n.obsada?.dowodca?.trim() ||
    n.obsada?.kierowca?.trim() ||
    n.obsada?.ratownicy?.trim()
  ) {
    return true;
  }
  if (n.dataZdarzenia?.trim() || n.photos?.length > 0 || n.poszkodowani?.length > 0) return true;
  if (n.czasyZdarzenia && Object.values(n.czasyZdarzenia).some(Boolean)) return true;
  return false;
};

const KdrScreen = () => {
  useActionKeepAwake('action-kdr-note');
  const { colors } = useTheme();
  const router = useRouter();
  const params = useLocalSearchParams<{ incidentId?: string }>();
  const requestedIncidentId = Array.isArray(params.incidentId) ? params.incidentId[0] : params.incidentId;
  const isExistingIncidentRef = useRef<boolean>(false);
  const [skConfig, setSkConfig] = useState<SkConnectionConfig>({ skCode: '', kdrName: '' });
  const [skConfigLoaded, setSkConfigLoaded] = useState(false);
  const [skModalVisible, setSkModalVisible] = useState(false);
  const [templatesModalVisible, setTemplatesModalVisible] = useState(false);
  const [photosModalVisible, setPhotosModalVisible] = useState(false);
  const [previewPhotoIndex, setPreviewPhotoIndex] = useState<number | null>(null);
  const [timeModalStage, setTimeModalStage] = useState<{ key: ActionTimeKey; label: string } | null>(null);
  const [timeModalStep, setTimeModalStep] = useState<'choice' | 'picker'>('choice');
  const [pickerHour, setPickerHour] = useState<number>(new Date().getHours());
  const [pickerMinute, setPickerMinute] = useState<number>(new Date().getMinutes());
  const skConfigRef = useRef<SkConnectionConfig>({ skCode: '', kdrName: '' });
  const incidentIdRef = useRef<string>('');
  const [incidentId, setIncidentId] = useState('');
  const incidentCreatedAtRef = useRef<number>(Date.now());
  const [syncStatus, setSyncStatus] = useState<IncidentSyncStatus>('pending');
  const [isConnected, setIsConnected] = useState(true);
  const syncTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const localSaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingLocalIncidentRef = useRef<StoredIncident | null>(null);
  const pendingSyncIncidentRef = useRef<StoredIncident | null>(null);
  const skipNextAutoSaveRef = useRef<boolean>(false);
  const isMountedRef = useRef(true);
  const skConfigured = isSkConfigComplete(skConfig);
  const [note, setNote] = useState<KdrNote>(createEmptyKdrNote());
  const [recognizing, setRecognizing] = useState(false);
  const [dictationTarget, setDictationTarget] = useState<DictationTarget>(DEFAULT_DICTATION_TARGET);
  const dictationTargetRef = useRef<DictationTarget>(DEFAULT_DICTATION_TARGET);
  const selectionByFieldRef = useRef<Record<string, TextSelectionRange>>({});
  const lastDictationTranscript = useRef('');
  const manualDictationStop = useRef(false);
  const [gettingLocation, setGettingLocation] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [pcShareModalVisible, setPcShareModalVisible] = useState(false);
  const [pcShareSession, setPcShareSession] = useState<KdrPcShareSession | null>(null);
  const [pcShareLoading, setPcShareLoading] = useState(false);
  const [crewDatabase, setCrewDatabase] = useState<KdrCrewMember[]>([]);
  const [crewPickerRole, setCrewPickerRole] = useState<KdrCrewRole | null>(null);
  const [crewDbModalVisible, setCrewDbModalVisible] = useState(false);
  const [crewDbInitialRole, setCrewDbInitialRole] = useState<KdrCrewRole | null>(null);
  const [pcShareError, setPcShareError] = useState<string | null>(null);
  const pcShareSyncTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const anyModalOpen =
    crewDbModalVisible ||
    crewPickerRole !== null ||
    skModalVisible ||
    templatesModalVisible ||
    photosModalVisible ||
    pcShareModalVisible;

  const {
    scrollViewRef,
    keyboardPaddingBottom,
    scrollFocusedInputIntoView,
    scrollViewProps: keyboardScrollProps,
  } = useKeyboardScroll({ enabled: !anyModalOpen });

  const getTargetKey = (target: DictationTarget) =>
    target.kind === 'commander'
      ? `commander:${target.index}`
      : `${target.kind}:${String(target.field)}`;

  const registerDictationFocus = useCallback((target: DictationTarget, currentText: string) => {
    dictationTargetRef.current = target;
    const nextKey = getTargetKey(target);
    setDictationTarget((prev) => (getTargetKey(prev) === nextKey ? prev : target));
    if (!selectionByFieldRef.current[nextKey]) {
      selectionByFieldRef.current[nextKey] = { start: currentText.length, end: currentText.length };
    }
    scrollFocusedInputIntoView(90);
  }, [scrollFocusedInputIntoView]);

  const updateDictationSelection = useCallback((targetKey: string, selection: TextSelectionRange) => {
    selectionByFieldRef.current[targetKey] = selection;
  }, []);

  const resetDictationTargetToOpis = useCallback(() => {
    dictationTargetRef.current = DEFAULT_DICTATION_TARGET;
    setDictationTarget(DEFAULT_DICTATION_TARGET);
  }, []);

  const handleInsertTemplateToOpis = useCallback((templateContent: string) => {
    setNote((current) => {
      const trimmedExisting = current.opis.trim();
      const nextOpis = trimmedExisting ? `${current.opis}\n\n${templateContent}` : templateContent;
      selectionByFieldRef.current['note:opis'] = {
        start: nextOpis.length,
        end: nextOpis.length,
      };
      return ensureActionDate({
        ...current,
        opis: nextOpis,
        manuallyEdited: { ...current.manuallyEdited, opis: true },
      });
    });
  }, []);

  useEffect(() => {
    skConfigRef.current = skConfig;
  }, [skConfig]);

  useEffect(() => {
    incidentIdRef.current = incidentId;
    if (!incidentId) {
      setPcShareSession(null);
      return;
    }
    let active = true;
    getActiveKdrPcShare(incidentId).then((sess) => {
      if (active) {
        setPcShareSession(sess);
      }
    });
    return () => {
      active = false;
    };
  }, [incidentId]);

  // Sygnał obecności (presence) dla panelu SK:
  // - active: true po wejściu w Notatkę KDR i co 5 min podczas aktywnej pracy
  // - active: false + aktualny timestamp przy wyjściu z ekranu lub przejściu aplikacji w tło
  //   (panel SK uznaje KDR za Online przez 1h od ostatniego lastSeen)
  useEffect(() => {
    if (!skConfigLoaded || !skConfigured) return;

    void updateKdrPresence(skConfig, { active: true, force: true });

    const heartbeatId = setInterval(() => {
      if (AppState.currentState === 'active') {
        void updateKdrPresence(skConfigRef.current, { active: true });
      }
    }, 5 * 60 * 1000);

    const appStateSub = AppState.addEventListener('change', (nextState) => {
      const cfg = skConfigRef.current;
      if (!isSkConfigComplete(cfg)) return;
      if (nextState === 'active') {
        void updateKdrPresence(cfg, { active: true, force: true });
      } else {
        void updateKdrPresence(cfg, { active: false, force: true });
      }
    });

    return () => {
      clearInterval(heartbeatId);
      appStateSub.remove();
      const cfg = skConfigRef.current;
      if (isSkConfigComplete(cfg)) {
        void updateKdrPresence(cfg, { active: false, force: true });
      }
    };
  }, [skConfigLoaded, skConfigured, skConfig]);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      loadSkConnectionConfig().then(async (cfg) => {
        if (!active) return;
        const prevSkCode = skConfigRef.current.skCode;
        const skCodeChangedWhileAway = Boolean(prevSkCode) && prevSkCode !== cfg.skCode;

        if (skCodeChangedWhileAway) {
          if (syncTimer.current) {
            clearTimeout(syncTimer.current);
            syncTimer.current = null;
          }
          if (localSaveTimer.current) {
            clearTimeout(localSaveTimer.current);
            localSaveTimer.current = null;
          }
          pendingLocalIncidentRef.current = null;
          pendingSyncIncidentRef.current = null;

          const incidents = await loadStoredIncidents();
          if (!active) return;
          const existing = incidents.find((item) => item.incidentId === incidentIdRef.current);
          if (existing) {
            setSyncStatus(isSkConfigComplete(cfg) ? existing.syncStatus : 'unconfigured');
          } else {
            setSyncStatus(isSkConfigComplete(cfg) ? 'synced' : 'unconfigured');
          }
        }

        setSkConfig((prev) =>
          prev.skCode === cfg.skCode && prev.kdrName === cfg.kdrName ? prev : cfg,
        );
      });
      return () => {
        active = false;
      };
    }, []),
  );

  useSpeechRecognitionEvent('start', () => setRecognizing(true));
  useSpeechRecognitionEvent('end', () => {
    if (manualDictationStop.current) {
      setRecognizing(false);
      return;
    }
    try {
      ExpoSpeechRecognitionModule.start({ lang: 'pl-PL', interimResults: true, continuous: true });
    } catch {
      manualDictationStop.current = true;
      setRecognizing(false);
    }
  });
  useSpeechRecognitionEvent('error', (event) => {
    manualDictationStop.current = true;
    setRecognizing(false);
    Alert.alert('Rozpoznawanie mowy', event.message || 'Nie udało się rozpoznać dyktowania.');
  });

  useEffect(() => {
    return () => {
      manualDictationStop.current = true;
      try {
        ExpoSpeechRecognitionModule.stop();
      } catch {
        // Ignore if not running
      }
    };
  }, []);

  useSpeechRecognitionEvent('result', (event) => {
    if (!event.isFinal) return;
    const transcript = event.results?.[0]?.transcript?.trim();
    if (!transcript) return;

    let newText = transcript;
    if (lastDictationTranscript.current) {
      if (transcript === lastDictationTranscript.current) return;
      if (transcript.startsWith(lastDictationTranscript.current)) {
        newText = transcript.slice(lastDictationTranscript.current.length).trim();
      }
    }
    if (!newText) return;
    lastDictationTranscript.current = transcript;

    const target = dictationTargetRef.current;
    const targetKey = getTargetKey(target);
    const currentSelection = selectionByFieldRef.current[targetKey] ?? null;

    setNote((current) => {
      if (target.kind === 'commander') {
        const currentList = getNoteCommanders(current);
        const idx = target.index;
        const existingItem = currentList[idx] || createEmptyCommanderEntry(idx + 1);
        const existingVal = String(existingItem.name ?? '');
        const { text: nextVal, nextCursor } = insertTextAtSelection(
          existingVal,
          newText,
          currentSelection,
        );
        selectionByFieldRef.current[targetKey] = { start: nextCursor, end: nextCursor };
        const nextList = [...currentList];
        nextList[idx] = { ...existingItem, name: nextVal };
        return ensureActionDate({
          ...current,
          kierujacyDzialaniami: nextList,
          kierowalDzialaniami: nextList[0]?.name ?? '',
          kierowalOdGodziny: nextList[0]?.fromTime ?? '',
          manuallyEdited: { ...current.manuallyEdited, kierowalDzialaniami: true },
        });
      }

      if (target.kind === 'crew') {
        const existingCrew = current.obsada || { dowodca: '', kierowca: '', ratownicy: '' };
        const existingVal = String(existingCrew[target.field] ?? '');
        const { text: nextVal, nextCursor } = insertTextAtSelection(
          existingVal,
          newText,
          currentSelection,
        );
        selectionByFieldRef.current[targetKey] = { start: nextCursor, end: nextCursor };
        return ensureActionDate({
          ...current,
          obsada: { ...existingCrew, [target.field]: nextVal },
          manuallyEdited: { ...current.manuallyEdited, obsada: true },
        });
      }

      const existingVal = String(current[target.field] ?? '');
      const { text: nextVal, nextCursor } = insertTextAtSelection(
        existingVal,
        newText,
        currentSelection,
      );
      selectionByFieldRef.current[targetKey] = { start: nextCursor, end: nextCursor };

      if (target.field === 'notatkaGlosowa') {
        return ensureActionDate(
          parseKdrDictation(nextVal, { ...current, notatkaGlosowa: nextVal }).note,
        );
      }

      return ensureActionDate({
        ...current,
        [target.field]: nextVal,
        manuallyEdited: { ...current.manuallyEdited, [target.field]: true },
      });
    });
  });

  const ensureActionDate = (current: KdrNote): KdrNote =>
    current.dataZdarzenia ? current : { ...current, dataZdarzenia: formatDatePl(new Date()) };

  const markManual = (field: string, update: (current: KdrNote) => KdrNote) => {
    setNote((current) => {
      const next = ensureActionDate(update(current));
      return { ...next, manuallyEdited: { ...next.manuallyEdited, [field]: true } };
    });
  };

  const setField = (field: keyof KdrNote, value: any) =>
    markManual(field as string, (current) => ({ ...current, [field]: value }));

  const toggleArray = (
    field:
      | 'podrodzajeMz'
      | 'prowadzonoDzialania'
      | 'uzytySprzet'
      | 'miejscaDzialan'
      | 'rodzajBudynku',
    value: string,
  ) => {
    markManual(field, (current) => {
      const list = (current[field] || []) as string[];
      return {
        ...current,
        [field]: list.includes(value) ? list.filter((item) => item !== value) : [...list, value],
      };
    });
  };

  const toggleWaterSource = (source: string) => {
    markManual('zrodlaWody', (current) => {
      const list = current.zrodlaWody || [];
      const exists = list.includes(source);
      const nextList = exists ? list.filter((item) => item !== source) : [...list, source];
      const nextAmounts = { ...(current.zrodlaWodyIlosc || {}) };
      if (!exists) {
        // Automatycznie przekopiuj wartość domyślną z pola "Zużyto: wody" (format 0,000)
        nextAmounts[source] = current.zuzycieWody ? String(current.zuzycieWody) : '0,000';
      } else {
        delete nextAmounts[source];
      }
      return {
        ...current,
        zrodlaWody: nextList,
        zrodlaWodyIlosc: nextAmounts,
        manuallyEdited: { ...current.manuallyEdited, zrodlaWodyIlosc: true },
      };
    });
  };

  const changeWaterSourceAmount = (source: string, value: string) => {
    markManual('zrodlaWodyIlosc', (current) => ({
      ...current,
      zrodlaWodyIlosc: { ...(current.zrodlaWodyIlosc || {}), [source]: value },
    }));
  };

  const syncStreamsTotal = (
    changedField: 'pradyWody' | 'pradyProszku' | 'pradyPiany',
    nextVal: string,
  ) => {
    setNote((current) => {
      const w = Number((changedField === 'pradyWody' ? nextVal : current.pradyWody) || 0) || 0;
      const pr = Number((changedField === 'pradyProszku' ? nextVal : current.pradyProszku) || 0) || 0;
      const pi = Number((changedField === 'pradyPiany' ? nextVal : current.pradyPiany) || 0) || 0;
      const total = w + pr + pi;
      return {
        ...current,
        liczbaPradow: total > 0 ? String(total) : '',
      };
    });
  };

  const startDictation = async () => {
    setNote((current) => ensureActionDate(current));
    if (recognizing) {
      manualDictationStop.current = true;
      try {
        ExpoSpeechRecognitionModule.stop();
      } catch {
        setRecognizing(false);
      }
      return;
    }
    try {
      const permissions = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
      if (!permissions.granted) {
        Alert.alert('Brak uprawnienia', 'Zezwól na dostęp do mikrofonu i rozpoznawanie mowy.');
        return;
      }
      manualDictationStop.current = false;
      lastDictationTranscript.current = '';
      ExpoSpeechRecognitionModule.start({ lang: 'pl-PL', interimResults: true, continuous: true });
    } catch (error: any) {
      manualDictationStop.current = true;
      setRecognizing(false);
      Alert.alert(
        'Rozpoznawanie mowy',
        error?.message || 'Nie udało się uruchomić rozpoznawania mowy na tym urządzeniu.',
      );
    }
  };

  const updateObjectDimension = (key: keyof KdrObjectDimensions, value: string) => {
    markManual('wielkoscObiektu', (current) => {
      const baseDims =
        current.wymiaryObiektu && (current.wymiaryObiektu.dl || current.wymiaryObiektu.szer || current.wymiaryObiektu.wys)
          ? current.wymiaryObiektu
          : parseLegacyDimensions(current.wielkoscObiektu);
      const nextDims: KdrObjectDimensions = { ...baseDims, [key]: value };
      return {
        ...current,
        wymiaryObiektu: nextDims,
        wielkoscObiektu: formatDimensionsSummary(nextDims),
        manuallyEdited: { ...current.manuallyEdited, wymiaryObiektu: true },
      };
    });
  };

  const resolvedObjectDimensions: KdrObjectDimensions =
    note.wymiaryObiektu && (note.wymiaryObiektu.dl || note.wymiaryObiektu.szer || note.wymiaryObiektu.wys)
      ? note.wymiaryObiektu
      : parseLegacyDimensions(note.wielkoscObiektu);

  const changeJopCount = (name: string, type: 'vehicles' | 'persons', delta: number) => {
    markManual(type === 'vehicles' ? 'jopPojazdy' : 'jopOsoby', (current) => {
      if (type === 'vehicles') {
        const oldValue = parseInt(current.jopPojazdy?.[name] || '0', 10);
        const nextValue = Math.max(0, (Number.isFinite(oldValue) ? oldValue : 0) + delta);
        return { ...current, jopPojazdy: { ...(current.jopPojazdy || {}), [name]: String(nextValue) } };
      }
      const oldValue = parseInt(current.jopOsoby?.[name] || '0', 10);
      const nextValue = Math.max(0, (Number.isFinite(oldValue) ? oldValue : 0) + delta);
      return { ...current, jopOsoby: { ...(current.jopOsoby || {}), [name]: String(nextValue) } };
    });
  };

  const changePodmiotCount = (name: string, type: 'vehicles' | 'persons', delta: number) => {
    markManual(type === 'vehicles' ? 'pozostalePodmioty' : 'pozostalePodmiotyOsoby', (current) => {
      if (type === 'vehicles') {
        const oldValue = parseInt(current.pozostalePodmioty?.[name] || '0', 10);
        const nextValue = Math.max(0, (Number.isFinite(oldValue) ? oldValue : 0) + delta);
        return { ...current, pozostalePodmioty: { ...(current.pozostalePodmioty || {}), [name]: String(nextValue) } };
      }
      const oldValue = parseInt(current.pozostalePodmiotyOsoby?.[name] || '0', 10);
      const nextValue = Math.max(0, (Number.isFinite(oldValue) ? oldValue : 0) + delta);
      return {
        ...current,
        pozostalePodmiotyOsoby: { ...(current.pozostalePodmiotyOsoby || {}), [name]: String(nextValue) },
      };
    });
  };

  const changeAccidentCount = (
    rowKey: SwdAccidentRowKey,
    column: 'smiertelne' | 'ranni',
    delta: number,
  ) => {
    markManual('wypadki', (current) => {
      const prevRow = current.wypadki?.[rowKey] || { smiertelne: '', ranni: '' };
      const oldVal = parseInt(prevRow[column] || '0', 10);
      const nextVal = Math.max(0, (Number.isFinite(oldVal) ? oldVal : 0) + delta);
      return {
        ...current,
        wypadki: {
          ...current.wypadki,
          [rowKey]: { ...prevRow, [column]: String(nextVal) },
        },
      };
    });
  };

  const addVictim = () => {
    markManual('poszkodowani', (current) => {
      const list = current.poszkodowani || [];
      const nextEntry: KdrVictimEntry = {
        id: `P${list.length + 1}`,
        wiek: '',
        plec: '',
      };
      return { ...current, poszkodowani: [...list, nextEntry] };
    });
  };

  const updateVictim = (index: number, patch: Partial<KdrVictimEntry>) => {
    markManual('poszkodowani', (current) => {
      const list = [...(current.poszkodowani || [])];
      if (!list[index]) return current;
      list[index] = { ...list[index], ...patch };
      return { ...current, poszkodowani: list };
    });
  };

  const removeVictim = (index: number) => {
    markManual('poszkodowani', (current) => {
      const list = (current.poszkodowani || [])
        .filter((_, idx) => idx !== index)
        .map((item, idx) => ({ ...item, id: `P${idx + 1}` }));
      return { ...current, poszkodowani: list };
    });
  };

  const updateCrewField = (field: keyof KdrCrewInfo, value: string) => {
    markManual('obsada', (current) => ({
      ...current,
      obsada: { ...(current.obsada || { dowodca: '', kierowca: '', ratownicy: '' }), [field]: value },
    }));
  };

  const updateCommandersList = (
    updater: (list: KdrCommanderEntry[]) => KdrCommanderEntry[],
    manualField: 'kierowalDzialaniami' | 'kierowalOdGodziny' = 'kierowalDzialaniami',
  ) => {
    markManual(manualField, (current) => {
      const updated = updater(getNoteCommanders(current));
      const safeList = (updated.length > 0 ? updated : [createEmptyCommanderEntry(1)]).map(
        (entry, idx) => ({
          ...entry,
          id: `KDR-${idx + 1}`,
        }),
      );
      return {
        ...current,
        kierujacyDzialaniami: safeList,
        kierowalDzialaniami: safeList[0]?.name ?? '',
        kierowalOdGodziny: safeList[0]?.fromTime ?? '',
      };
    });
  };

  const updateCommanderField = (index: number, field: 'name' | 'fromTime', value: string) => {
    updateCommandersList(
      (list) => {
        const next = [...list];
        const currentEntry = next[index] || createEmptyCommanderEntry(index + 1);
        next[index] = { ...currentEntry, [field]: value };
        return next;
      },
      field === 'fromTime' ? 'kierowalOdGodziny' : 'kierowalDzialaniami',
    );
  };

  const addCommanderEntry = () => {
    updateCommandersList((list) => [
      ...list,
      {
        ...createEmptyCommanderEntry(list.length + 1),
        fromTime: formatTimeHm(new Date()),
      },
    ]);
  };

  const removeCommanderEntry = (index: number) => {
    if (
      dictationTargetRef.current.kind === 'commander' &&
      dictationTargetRef.current.index >= index
    ) {
      resetDictationTargetToOpis();
    }
    updateCommandersList((list) => list.filter((_, idx) => idx !== index));
  };

  const copyKdrCallsignForIndex = (index: number) => {
    const callsign = skConfig.kdrName.trim();
    if (!callsign) {
      Alert.alert(
        'Brak kryptonimu KDR',
        'Najpierw wpisz swój Kryptonim / KDR w ustawieniach „Połączenie z SK”.',
        [
          { text: 'Anuluj', style: 'cancel' },
          { text: 'Ustaw SK', onPress: openSkModal },
        ],
      );
      return;
    }
    updateCommanderField(index, 'name', callsign);
  };

  const handleSelectCrewSingle = (displayName: string) => {
    if (crewPickerRole === 'dowodca') {
      updateCrewField('dowodca', displayName);
    } else if (crewPickerRole === 'kierowca') {
      updateCrewField('kierowca', displayName);
    }
  };

  const handleAddCrewRescuers = (displayNames: string[]) => {
    const nextValue = appendRescuersCommaSeparated(note.obsada?.ratownicy || '', displayNames);
    updateCrewField('ratownicy', nextValue);
  };

  const handleOpenCrewDatabase = (preselectedRole: KdrCrewRole | null = null) => {
    setCrewPickerRole(null);
    setCrewDbInitialRole(preselectedRole);
    setCrewDbModalVisible(true);
  };

  const fetchTimeForCommander = (index: number) => {
    if (index === 0) {
      const onSceneTime = note.czasyZdarzenia?.naMiejscu;
      if (onSceneTime) {
        updateCommanderField(0, 'fromTime', onSceneTime);
        return;
      }
    }
    updateCommanderField(index, 'fromTime', formatTimeHm(new Date()));
  };

  const openSkModal = () => {
    setSkModalVisible(true);
  };

  const handleBeforeSkApply = async (analysis: SkConfigChangeAnalysis) => {
    if (syncTimer.current) {
      clearTimeout(syncTimer.current);
      syncTimer.current = null;
    }
    if (localSaveTimer.current) {
      clearTimeout(localSaveTimer.current);
      localSaveTimer.current = null;
    }

    if (analysis.kind === 'sk_changed' || analysis.kind === 'kdr_changed') {
      pendingSyncIncidentRef.current = null;
      if (pendingLocalIncidentRef.current) {
        const toFlush = pendingLocalIncidentRef.current;
        pendingLocalIncidentRef.current = null;
        await saveStoredIncident(toFlush);
      } else if (incidentId && (isExistingIncidentRef.current || hasMeaningfulNoteContent(note))) {
        const now = Date.now();
        const createdAt = incidentCreatedAtRef.current;
        await saveStoredIncident({
          incidentId,
          skCode: analysis.oldConfig.skCode || undefined,
          kdrDisplayName: analysis.oldConfig.kdrName || undefined,
          note: { ...note, updatedAt: now, createdAt, syncStatus: 'pending' },
          createdAt,
          updatedAt: now,
          syncStatus: 'pending',
        });
        isExistingIncidentRef.current = true;
      }
    }
  };

  const handleSkConfigCompleted = async (result: ApplySkConfigChangeResult) => {
    if (!isMountedRef.current) return;
    const saved = result.savedConfig;

    if (result.kind === 'sk_changed') {
      setSkConfig(saved);

      if (!isSkConfigComplete(saved)) {
        setSyncStatus('unconfigured');
        Alert.alert(
          'Zmieniono kod SK',
          'Kopie notatek z poprzedniego SK zostały usunięte z serwera Firebase. Wszystkie Twoje notatki i zdjęcia pozostały bezpieczne w pamięci telefonu.',
        );
        return;
      }

      if (incidentId && (isExistingIncidentRef.current || hasMeaningfulNoteContent(note))) {
        const now = Date.now();
        const createdAt = incidentCreatedAtRef.current;
        const activeIncident: StoredIncident = {
          incidentId,
          skCode: saved.skCode,
          kdrDisplayName: saved.kdrName,
          note: { ...note, updatedAt: now, createdAt, syncStatus: 'pending' },
          createdAt,
          updatedAt: now,
          syncStatus: 'pending',
        };
        await saveStoredIncident(activeIncident);
        isExistingIncidentRef.current = true;
        const status = await syncIncidentToSk(activeIncident, saved);
        if (isMountedRef.current) {
          setSyncStatus(status);
        }
        Alert.alert(
          'Zmieniono kod SK',
          'Nowy kod SK został zapisany. Bieżąca otwarta notatka została wysłana do nowego SK, a starsze notatki pozostały bezpieczne tylko w telefonie (usunięto ich kopie z serwera poprzedniego SK).',
        );
        return;
      }

      setSyncStatus('synced');
      Alert.alert(
        'Zmieniono kod SK',
        'Nowy kod SK został zapisany. Starsze notatki zostały usunięte z serwera poprzedniego SK i pozostały bezpieczne w historii telefonu (nie będą wysyłane do nowego SK).',
      );
      return;
    }

    setSkConfig(saved);

    if (result.kind === 'kdr_changed') {
      if (!isSkConfigComplete(saved)) {
        setSyncStatus('unconfigured');
        Alert.alert(
          'Zmieniono kryptonim KDR',
          'Stare kopie notatek zostały usunięte z serwera Firebase. Uzupełnij Kryptonim / KDR, aby ponownie włączyć synchronizację.',
        );
        return;
      }

      if (incidentId) {
        const updatedIncidents = await loadStoredIncidents();
        if (!isMountedRef.current) return;
        const current = updatedIncidents.find((item) => item.incidentId === incidentId);
        setSyncStatus(current ? current.syncStatus : 'pending');
      }

      const offlineNote =
        result.queuedMigrationCount > 0
          ? ' Notatki oczekujące na sieć przeniosą się automatycznie po odzyskaniu zasięgu.'
          : '';
      Alert.alert(
        'Zmieniono kryptonim KDR',
        `Nowy kryptonim został zapisany.${offlineNote}`,
      );
      return;
    }

    if (!isSkConfigComplete(saved)) {
      setSyncStatus('unconfigured');
      Alert.alert(
        'Połączenie z SK',
        'Uzupełnij oba pola (Kod SK oraz Kryptonim / KDR), aby włączyć wysyłanie notatek do Stanowiska Kierowania.',
      );
      return;
    }

    if (incidentId && (isExistingIncidentRef.current || hasMeaningfulNoteContent(note))) {
      const now = Date.now();
      const createdAt = incidentCreatedAtRef.current;
      const currentIncident: StoredIncident = {
        incidentId,
        skCode: saved.skCode,
        kdrDisplayName: saved.kdrName,
        note: { ...note, updatedAt: now, createdAt, syncStatus: 'pending' },
        createdAt,
        updatedAt: now,
        syncStatus: 'pending',
      };
      const status = await syncIncidentToSk(currentIncident, saved);
      if (isMountedRef.current) {
        setSyncStatus(status);
      }
      void syncPendingIncidents(saved);
    }
  };

  useEffect(() => {
    isMountedRef.current = true;
    let mounted = true;
    const initialize = async () => {
      const [config, savedCrew] = await Promise.all([
        loadSkConnectionConfig(),
        loadCrewDatabase(),
      ]);
      if (!mounted) return;
      setSkConfig(config);
      setCrewDatabase(savedCrew);
      setSkConfigLoaded(true);

      if (requestedIncidentId) {
        const incidents = await loadStoredIncidents();
        if (!mounted) return;
        const existing = incidents.find((item) => item.incidentId === requestedIncidentId);
        if (existing) {
          const preservedCreatedAt = existing.createdAt || existing.note.createdAt || Date.now();
          incidentCreatedAtRef.current = preservedCreatedAt;
          isExistingIncidentRef.current = true;
          skipNextAutoSaveRef.current = true;
          setIncidentId(existing.incidentId);
          setNote({ ...normalizeKdrNote(existing.note), createdAt: preservedCreatedAt });
          setSyncStatus(isSkConfigComplete(config) ? existing.syncStatus : 'unconfigured');
        } else {
          const initialCreatedAt = Date.now();
          incidentCreatedAtRef.current = initialCreatedAt;
          isExistingIncidentRef.current = false;
          setIncidentId(createIncidentId());
          setNote({ ...createEmptyKdrNote(), createdAt: initialCreatedAt });
          setSyncStatus(isSkConfigComplete(config) ? 'synced' : 'unconfigured');
        }
      } else {
        const initialCreatedAt = Date.now();
        incidentCreatedAtRef.current = initialCreatedAt;
        isExistingIncidentRef.current = false;
        setIncidentId(createIncidentId());
        setNote({ ...createEmptyKdrNote(), createdAt: initialCreatedAt });
        setSyncStatus(isSkConfigComplete(config) ? 'synced' : 'unconfigured');
      }
    };
    initialize();
    const unsubscribe = NetInfo.addEventListener((state) => {
      const online = Boolean(state.isConnected) && state.isInternetReachable !== false;
      setIsConnected(online);
      if (online) {
        void syncPendingIncidents();
      }
    });
    return () => {
      mounted = false;
      isMountedRef.current = false;
      unsubscribe();
      if (syncTimer.current) {
        clearTimeout(syncTimer.current);
        syncTimer.current = null;
      }
      if (localSaveTimer.current) {
        clearTimeout(localSaveTimer.current);
        localSaveTimer.current = null;
      }
      if (pcShareSyncTimer.current) {
        clearTimeout(pcShareSyncTimer.current);
        pcShareSyncTimer.current = null;
      }
      const toFlushLocal = pendingLocalIncidentRef.current;
      const toFlushSync = pendingSyncIncidentRef.current;
      pendingLocalIncidentRef.current = null;
      pendingSyncIncidentRef.current = null;

      if (toFlushLocal || toFlushSync) {
        const latestSkConfig = skConfigRef.current;
        void (async () => {
          if (toFlushLocal) {
            await saveStoredIncident(toFlushLocal);
          }
          if (toFlushSync && isSkConfigComplete(latestSkConfig)) {
            await syncIncidentToSk(toFlushSync, latestSkConfig);
          }
        })();
      }
    };
  }, [requestedIncidentId]);

  useEffect(() => {
    if (!skConfigLoaded || !incidentId) return;
    if (skipNextAutoSaveRef.current) {
      skipNextAutoSaveRef.current = false;
      return;
    }
    if (!isExistingIncidentRef.current && !hasMeaningfulNoteContent(note)) {
      return;
    }
    isExistingIncidentRef.current = true;

    const now = Date.now();
    const createdAt = incidentCreatedAtRef.current;
    const nextStatus: IncidentSyncStatus = skConfigured ? 'pending' : 'unconfigured';
    const noteStatus: KdrNote['syncStatus'] = nextStatus === 'unconfigured' ? 'pending' : nextStatus;
    const incident: StoredIncident = {
      incidentId,
      skCode: skConfig.skCode || undefined,
      kdrDisplayName: skConfig.kdrName || undefined,
      note: { ...note, updatedAt: now, createdAt, syncStatus: noteStatus },
      createdAt,
      updatedAt: now,
      syncStatus: nextStatus,
    };

    pendingLocalIncidentRef.current = incident;
    if (localSaveTimer.current) clearTimeout(localSaveTimer.current);
    localSaveTimer.current = setTimeout(() => {
      localSaveTimer.current = null;
      const toSave = pendingLocalIncidentRef.current;
      pendingLocalIncidentRef.current = null;
      if (toSave) {
        void saveStoredIncident(toSave);
      }
    }, 300);

    if (pcShareSyncTimer.current) clearTimeout(pcShareSyncTimer.current);
    if (isKdrPcShareActive(pcShareSession)) {
      pcShareSyncTimer.current = setTimeout(() => {
        pcShareSyncTimer.current = null;
        void syncActiveKdrPcShareIfPresent(incident, skConfig.kdrName);
      }, 1200);
    }

    if (syncTimer.current) clearTimeout(syncTimer.current);

    if (!skConfigured) {
      pendingSyncIncidentRef.current = null;
      setSyncStatus('unconfigured');
      return () => {
        if (pcShareSyncTimer.current) clearTimeout(pcShareSyncTimer.current);
      };
    }

    setSyncStatus('pending');
    pendingSyncIncidentRef.current = incident;

    syncTimer.current = setTimeout(async () => {
      syncTimer.current = null;
      if (pendingSyncIncidentRef.current?.updatedAt === incident.updatedAt) {
        pendingSyncIncidentRef.current = null;
      }
      try {
        const status = await syncIncidentToSk(incident, skConfig);
        if (isMountedRef.current) {
          setSyncStatus(status);
        }
      } catch {
        if (isMountedRef.current) {
          setSyncStatus('pending');
        }
      }
    }, 1500);
    return () => {
      if (syncTimer.current) clearTimeout(syncTimer.current);
      if (pcShareSyncTimer.current) clearTimeout(pcShareSyncTimer.current);
    };
  }, [note, skConfig, skConfigLoaded, skConfigured, incidentId, pcShareSession]);

  const buildCurrentIncidentSnapshot = (): StoredIncident => {
    const now = Date.now();
    const createdAt = incidentCreatedAtRef.current;
    const nextStatus: IncidentSyncStatus = skConfigured ? syncStatus : 'unconfigured';
    const noteStatus: KdrNote['syncStatus'] =
      nextStatus === 'unconfigured' ? 'pending' : nextStatus;
    return {
      incidentId: incidentId || createIncidentId(),
      skCode: skConfig.skCode || undefined,
      kdrDisplayName: skConfig.kdrName || undefined,
      note: { ...note, updatedAt: now, createdAt, syncStatus: noteStatus },
      createdAt,
      updatedAt: now,
      syncStatus: nextStatus,
    };
  };

  const startOrRefreshPcShare = async (forceNewCode: boolean) => {
    setPcShareModalVisible(true);
    setPcShareLoading(true);
    setPcShareError(null);
    try {
      const snapshot = buildCurrentIncidentSnapshot();
      if (!incidentId) {
        setIncidentId(snapshot.incidentId);
      }
      const session = await createOrUpdateKdrPcShare(snapshot, {
        forceNewCode,
        kdrDisplayName: skConfig.kdrName,
      });
      if (isMountedRef.current) {
        setPcShareSession(session);
      }
    } catch (err: any) {
      if (isMountedRef.current) {
        setPcShareError(err?.message || 'Nie udało się udostępnić notatki na komputer.');
      }
    } finally {
      if (isMountedRef.current) {
        setPcShareLoading(false);
      }
    }
  };

  const handleOpenPcShare = () => {
    void startOrRefreshPcShare(false);
  };

  const handleGenerateNewPcShareCode = () => {
    void startOrRefreshPcShare(true);
  };

  const handleStopPcShare = async () => {
    const currentId = incidentIdRef.current;
    setPcShareSession(null);
    setPcShareModalVisible(false);
    if (currentId) {
      await revokeKdrPcShare(currentId);
    }
  };

  const getLocationAndWeather = async () => {
    setGettingLocation(true);
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (!permission.granted) throw new Error('Brak uprawnienia do lokalizacji');
      const location = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });

      let address = '';
      try {
        const [geocode] = await Location.reverseGeocodeAsync(location.coords);
        address = geocode
          ? [geocode.street, geocode.streetNumber, geocode.postalCode, geocode.city].filter(Boolean).join(' ')
          : '';
      } catch {
        address = '';
      }

      let weatherText = '';
      try {
        const response = await fetchWithTimeout(
          `https://api.open-meteo.com/v1/forecast?latitude=${location.coords.latitude}&longitude=${location.coords.longitude}&current=temperature_2m,wind_speed_10m,wind_direction_10m,precipitation,weather_code,is_day&timezone=auto`,
          {},
          10000,
        );
        if (response.ok) {
          const weather = await response.json();
          const windDir = formatWindDirection(weather.current?.wind_direction_10m);
          const condition = formatWmoWeatherCondition(
            weather.current?.weather_code,
            weather.current?.is_day,
          );
          weatherText = weather.current
            ? `${condition ? `${condition}, ` : ''}${weather.current.temperature_2m}°C, wiatr ${weather.current.wind_speed_10m} km/h${windDir ? ` ${windDir}` : ''}`
            : '';
        }
      } catch {
        weatherText = '';
      }

      if (!address && !weatherText) {
        const coordsFallback = `${location.coords.latitude.toFixed(5)}, ${location.coords.longitude.toFixed(5)}`;
        markManual('adres', (current) => ({ ...current, adres: current.adres || coordsFallback }));
        Alert.alert(
          'Lokalizacja i pogoda',
          'Brak połączenia z siecią — zapisano współrzędne GPS. Warunki atmosferyczne (pkt 33.4) wymagają dostępu do internetu.',
        );
        return;
      }

      markManual('adres', (current) => ({
        ...current,
        adres: address || current.adres,
        pogoda: weatherText || current.pogoda,
        manuallyEdited: {
          ...current.manuallyEdited,
          ...(weatherText ? { pogoda: true } : {}),
        },
      }));
    } catch (error: any) {
      Alert.alert('Lokalizacja i pogoda', error?.message || 'Nie udało się pobrać danych.');
    } finally {
      setGettingLocation(false);
    }
  };

  const addPhoto = async (fromCamera: boolean) => {
    try {
      const permission = fromCamera
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert(
          'Brak uprawnień',
          fromCamera
            ? 'Aplikacja potrzebuje dostępu do aparatu.'
            : 'Aplikacja potrzebuje dostępu do galerii zdjęć.',
        );
        return;
      }

      const includeBase64 = Platform.OS === 'web';
      const result = fromCamera
        ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.65, base64: includeBase64 })
        : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.65, allowsMultipleSelection: true, base64: includeBase64 });
      if (result.canceled) return;

      const remainingSlots = Math.max(0, 20 - note.photos.length);
      const selectedAssets = result.assets.slice(0, remainingSlots);
      const savedUris = await Promise.all(
        selectedAssets.map((asset, index) =>
          savePhotoToDisk(
            'kdr_photos',
            `${incidentId || 'draft'}_${Date.now()}_${index}.jpg`,
            { uri: asset.uri, base64: asset.base64 ?? undefined },
          ),
        ),
      );
      const validPhotos = savedUris.filter(Boolean);
      if (validPhotos.length > 0) {
        markManual('photos', (current) => ({ ...current, photos: [...current.photos, ...validPhotos].slice(0, 20) }));
      }
    } catch (error: any) {
      Alert.alert('Zdjęcia', error?.message || 'Nie udało się dodać zdjęcia.');
    }
  };

  const removePhotoAt = (index: number) => {
    const targetUri = note.photos[index];
    if (!targetUri) return;
    markManual('photos', (current) => ({
      ...current,
      photos: current.photos.filter((_, i) => i !== index),
    }));
    void deleteLocalPhoto(targetUri);
    setPreviewPhotoIndex((currentIdx) => {
      if (currentIdx === null) return null;
      if (currentIdx === index) return null;
      return currentIdx > index ? currentIdx - 1 : currentIdx;
    });
  };

  const setActionTime = (key: ActionTimeKey, timeValue: string) => {
    markManual('czasyZdarzenia', (current) => ({
      ...current,
      czasyZdarzenia: { ...(current.czasyZdarzenia || {}), [key]: timeValue },
    }));
  };

  const handleActionTimePress = (stage: { key: ActionTimeKey; label: string }) => {
    const existing = note.czasyZdarzenia?.[stage.key];
    if (!existing) {
      setActionTime(stage.key, formatTimeHm(new Date()));
      return;
    }
    const parsed = parseTimeHm(existing);
    setPickerHour(parsed.hour);
    setPickerMinute(parsed.minute);
    setTimeModalStep('choice');
    setTimeModalStage(stage);
  };

  const handleUseCurrentTimeInModal = () => {
    if (!timeModalStage) return;
    setActionTime(timeModalStage.key, formatTimeHm(new Date()));
    setTimeModalStage(null);
  };

  const handleSaveManualTime = () => {
    if (!timeModalStage) return;
    const formatted = `${String(pickerHour).padStart(2, '0')}:${String(pickerMinute).padStart(2, '0')}`;
    setActionTime(timeModalStage.key, formatted);
    setTimeModalStage(null);
  };

  const confirmRemovePhoto = (index: number) => {
    Alert.alert('Usuń zdjęcie', 'Czy na pewno chcesz usunąć to zdjęcie z notatki?', [
      { text: 'Anuluj', style: 'cancel' },
      { text: 'Usuń', style: 'destructive', onPress: () => removePhotoAt(index) },
    ]);
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      await exportKdrNote(note, { kdrDisplayName: skConfig.kdrName });
    } catch (error: any) {
      Alert.alert('Eksport PDF', error.message || 'Nie udało się wygenerować dokumentu.');
    } finally {
      setExporting(false);
    }
  };

  const activePodmiotyPreview = useMemo(() => {
    return SWD_POZOSTALE_PODMIOTY.map((name) => {
      const v = Number(note.pozostalePodmioty?.[name] || 0);
      const p = Number(note.pozostalePodmiotyOsoby?.[name] || 0);
      if (v <= 0 && p <= 0) return null;
      const parts: string[] = [];
      if (v > 0) parts.push(`${v} poj.`);
      if (p > 0) parts.push(`${p} os.`);
      return `${name}: ${parts.join(', ')}`;
    }).filter((item): item is string => Boolean(item));
  }, [note.pozostalePodmioty, note.pozostalePodmiotyOsoby]);

  const waterSourcesPreview = useMemo(() => {
    return (note.zrodlaWody || []).map((src) => {
      const qty = String(note.zrodlaWodyIlosc?.[src] ?? '').trim();
      return qty ? `${src} (${qty} m³)` : src;
    });
  }, [note.zrodlaWody, note.zrodlaWodyIlosc]);

  const section19Preview = useMemo(() => {
    const isNonZero = (val?: string) => {
      const trimmed = String(val ?? '').trim();
      if (!trimmed) return false;
      const num = Number(trimmed.replace(',', '.').match(/-?\d+(?:\.\d+)?/)?.[0]);
      return Number.isFinite(num) ? num > 0 : true;
    };
    const items: string[] = [];
    if (isNonZero(note.pradyWody)) items.push(`Prądy wody: ${note.pradyWody}`);
    if (isNonZero(note.pradyProszku)) items.push(`Prądy proszku: ${note.pradyProszku}`);
    if (isNonZero(note.pradyPiany)) items.push(`Prądy piany: ${note.pradyPiany}`);
    if (isNonZero(note.zuzycieWody)) items.push(`Woda: ${note.zuzycieWody} m³`);
    if (isNonZero(note.zuzyciePiany)) items.push(`Piana: ${note.zuzyciePiany} dm³`);
    if (isNonZero(note.zuzycieNeutralizatorow)) items.push(`Neutralizator: ${note.zuzycieNeutralizatorow} kg`);
    if (isNonZero(note.zuzycieSorbentu)) items.push(`Sorbent: ${note.zuzycieSorbentu} kg`);
    waterSourcesPreview.forEach((src) => items.push(src));
    return items;
  }, [
    note.pradyWody,
    note.pradyProszku,
    note.pradyPiany,
    note.zuzycieWody,
    note.zuzyciePiany,
    note.zuzycieNeutralizatorow,
    note.zuzycieSorbentu,
    waterSourcesPreview,
  ]);

  const medicalSectionPreview = useMemo(() => {
    const isPositive = (val?: string) => {
      const num = Number(String(val ?? '').trim().replace(',', '.'));
      return Number.isFinite(num) && num > 0;
    };
    const items: string[] = [];
    if (isPositive(note.medyczneRazem)) items.push(`Na terenie akcji: ${note.medyczneRazem}`);
    if (isPositive(note.medyczneKpp)) items.push(`Przez strażaków: ${note.medyczneKpp}`);
    if (isPositive(note.medycznePrzekazanoZrm)) items.push(`Przekazano ZRM: ${note.medycznePrzekazanoZrm}`);
    if (isPositive(note.medyczneEwakuowano)) items.push(`Ewakuowano: ${note.medyczneEwakuowano}`);

    const accidentLabels: Record<SwdAccidentRowKey, string> = {
      ratownicy: 'Ratownicy',
      strazacy: 'Strażacy',
      inneOsoby: 'Inne osoby',
      dzieci: 'Dzieci',
    };
    (['ratownicy', 'strazacy', 'inneOsoby', 'dzieci'] as SwdAccidentRowKey[]).forEach((key) => {
      const row = note.wypadki?.[key];
      const parts: string[] = [];
      if (isPositive(row?.smiertelne)) parts.push(`śm.: ${row.smiertelne}`);
      if (isPositive(row?.ranni)) parts.push(`ranni: ${row.ranni}`);
      if (parts.length > 0) items.push(`${accidentLabels[key]} (${parts.join(', ')})`);
    });
    return items;
  }, [
    note.medyczneRazem,
    note.medyczneKpp,
    note.medycznePrzekazanoZrm,
    note.medyczneEwakuowano,
    note.wypadki,
  ]);

  return (
    <KdrFormContext.Provider
      value={{ note, setField, registerDictationFocus, updateDictationSelection }}
    >
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
        <Stack.Screen options={{ title: 'Notatka z akcji KDR', headerShown: false }} />

        {/* Górna belka nawigacji + Połączenie z SK + Historia + Zdjęcia */}
        <View style={[styles.appBar, { backgroundColor: colors.primary }]}>
          <TouchableOpacity
            onPress={() => {
              if (router.canGoBack()) router.back();
              else router.replace('/akcja/historia-akcji' as any);
            }}
            style={styles.appBarButton}
          >
            <Ionicons name="chevron-back" size={26} color="#fff" />
          </TouchableOpacity>
          <View style={styles.skHeaderWrap}>
            <TouchableOpacity onPress={openSkModal} style={styles.skHeaderPill} activeOpacity={0.75}>
              <View style={styles.skHeaderTopRow}>
                <Ionicons name="radio" size={15} color="#fff" />
                <Text style={styles.skHeaderMainText} numberOfLines={1}>
                  {skConfigured ? `SK: ${skConfig.skCode} | KDR: ${skConfig.kdrName}` : 'Połączenie z SK'}
                </Text>
                <Ionicons name="create-outline" size={14} color="rgba(255,255,255,0.92)" />
              </View>
              <View style={styles.skHeaderBottomRow}>
                {(() => {
                  const isOfflineState = !isConnected || syncStatus === 'offline';
                  const badgeLabel = isOfflineState
                    ? 'Offline'
                    : syncStatus === 'local_only'
                      ? 'Tylko w tel.'
                      : !skConfigured || syncStatus === 'unconfigured'
                        ? 'Brak SK'
                        : syncStatus === 'synced'
                          ? 'Synchronizacja'
                          : 'Synchronizuje';
                  const badgeColor = isOfflineState
                    ? '#FF5252'
                    : syncStatus === 'local_only'
                      ? '#CFD8DC'
                      : !skConfigured || syncStatus === 'unconfigured'
                        ? '#FFB74D'
                        : syncStatus === 'synced'
                          ? '#6FE16F'
                          : '#FFB74D';
                  return (
                    <View
                      style={[
                        styles.syncStatusBadge,
                        isOfflineState && { backgroundColor: 'rgba(0,0,0,0.45)' },
                      ]}
                    >
                      <Text style={[styles.syncStatusText, { color: badgeColor }]}>
                        {badgeLabel}
                      </Text>
                    </View>
                  );
                })()}
                {!skConfigured ? (
                  <Text style={styles.skConfigureHint} numberOfLines={1}>Dotknij, aby ustawić</Text>
                ) : null}
              </View>
            </TouchableOpacity>
          </View>
          <View style={styles.photoControls}>
            <TouchableOpacity onPress={() => router.dismissTo('/akcja/historia-akcji' as any)} style={styles.appBarButton}>
              <Ionicons name="book" size={23} color="#fff" />
            </TouchableOpacity>
            <TouchableOpacity onPress={() => { setPreviewPhotoIndex(null); setPhotosModalVisible(true); }} style={styles.appBarButton}>
              <Ionicons name="images" size={23} color="#fff" />
              {note.photos.length > 0 && (
                <View style={styles.photoBadge}>
                  <Text style={styles.photoBadgeText}>{note.photos.length}</Text>
                </View>
              )}
            </TouchableOpacity>
          </View>
        </View>

        {skConfigLoaded && !skConfigured ? (
          <TouchableOpacity
            onPress={openSkModal}
            style={[styles.skWarningBanner, { backgroundColor: colors.card, borderBottomColor: colors.border }]}
            activeOpacity={0.85}
          >
            <Ionicons name="warning-outline" size={18} color="#F57C00" />
            <Text style={[styles.skWarningText, { color: colors.text }]}>
              Uzupełnij Kod SK i Kryptonim KDR w „Połączenie z SK”, aby wysyłać notatki do SK.
            </Text>
            <Text style={[styles.skWarningAction, { color: colors.primary }]}>Ustaw</Text>
          </TouchableOpacity>
        ) : null}

        {/* Statusy czasowe akcji */}
        <View style={[styles.actionTimesBar, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
          {ACTION_TIME_BUTTONS.map((stage) => {
            const savedTime = note.czasyZdarzenia?.[stage.key];
            return (
              <TouchableOpacity
                key={stage.key}
                onPress={() => handleActionTimePress(stage)}
                activeOpacity={0.8}
                style={[styles.actionTimeBtn, { backgroundColor: stage.color }]}
              >
                <Text style={styles.actionTimeLabel} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
                  {stage.label}
                </Text>
                {savedTime ? <Text style={styles.actionTimeValue}>{savedTime}</Text> : null}
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Stały wiersz: Szablony + Dyktuj (wyśrodkowane) */}
        <View style={[styles.stickyDictation, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
          <View style={styles.stickyDictationButtonsRow}>
            <TouchableOpacity
              onPress={() => {
                Keyboard.dismiss();
                setTemplatesModalVisible(true);
              }}
              style={[
                styles.compactTemplateBtn,
                { backgroundColor: colors.background, borderColor: colors.primary },
              ]}
              testID="kdr-open-templates-btn"
            >
              <Ionicons name="document-text-outline" size={19} color={colors.primary} />
              <Text style={[styles.templateBtnText, { color: colors.primary }]}>Szablony</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={startDictation}
              style={[styles.compactDictation, { backgroundColor: recognizing ? '#C8102E' : colors.primary }]}
            >
              {recognizing ? <ActivityIndicator color="#fff" /> : <Ionicons name="mic" size={19} color="#fff" />}
              <Text style={styles.dictationText}>{recognizing ? 'Zatrzymaj' : 'Dyktuj'}</Text>
            </TouchableOpacity>
          </View>
          {dictationTarget.kind !== 'note' || dictationTarget.field !== 'notatkaGlosowa' ? (
            <View
              style={[
                styles.dictationTargetChip,
                { backgroundColor: colors.background, borderColor: colors.primary },
              ]}
            >
              <Text style={[styles.dictationTargetText, { color: colors.text }]} numberOfLines={1}>
                Cel dyktowania: {dictationTarget.label}
              </Text>
              <TouchableOpacity
                onPress={resetDictationTargetToOpis}
                hitSlop={6}
                accessibilityLabel="Wróć z dyktowaniem do Notatka głosowa"
              >
                <Ionicons name="close-circle" size={16} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>
          ) : null}
        </View>

        <ScrollView
          ref={scrollViewRef}
          style={styles.scroll}
          contentContainerStyle={[
            styles.content,
            keyboardPaddingBottom > 0 && { paddingBottom: keyboardPaddingBottom },
          ]}
          keyboardShouldPersistTaps="handled"
          {...keyboardScrollProps}
        >
          {/* Notatka głosowa (dyktowanie + automatyczny parser) */}
          <Card title="Notatka głosowa">
            <Field
              field="notatkaGlosowa"
              dictationLabel="Notatka głosowa"
              placeholder="Dyktuj zwrotami jak w notatce, np. „Powierzchnia zdarzenia 34 m2”..."
              autoGrow
              noBottomMargin
            />
          </Card>

          {/* 33.1. Dane opisowe (szablony) */}
          <Card title="33.1. Dane opisowe (naciśnij w wybrane miejsce i dyktuj)">
            <Field
              field="opis"
              dictationLabel="33.1. Dane opisowe"
              placeholder="Wpisz dane opisowe lub użyj przycisku Szablony..."
              autoGrow
              noBottomMargin
            />
          </Card>

          {/* 4. Rodzaj zdarzenia */}
          <Card title="4. Rodzaj zdarzenia">
            <View style={[styles.segmented, { borderColor: colors.border }]}>
              {(['POŻAR', 'MZ', 'AF'] as const).map((value) => (
                <TouchableOpacity
                  key={value}
                  onPress={() => {
                    setField('incidentType', value);
                    if (
                      value === 'AF' &&
                      (dictationTargetRef.current.kind === 'commander' ||
                        (dictationTargetRef.current.kind === 'note' &&
                          (dictationTargetRef.current.field === 'przyczynaOpis' ||
                            dictationTargetRef.current.field === 'kierowalDzialaniami' ||
                            dictationTargetRef.current.field === 'koordynatorMedyczny')))
                    ) {
                      resetDictationTargetToOpis();
                    }
                  }}
                  style={[styles.segment, note.incidentType === value && { backgroundColor: colors.primary }]}
                >
                  <Text style={{ color: note.incidentType === value ? '#fff' : colors.text, fontWeight: '800', fontSize: 14 }}>
                    {value}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {note.incidentType === 'POŻAR' ? (
              <SubSectionBox title="Wielkość pożaru">
                <Chips
                  values={kdrParserConfig.fireSizes}
                  selected={note.wielkoscPozaru ? [note.wielkoscPozaru] : []}
                  onToggle={(value) => setField('wielkoscPozaru', note.wielkoscPozaru === value ? '' : value)}
                />
              </SubSectionBox>
            ) : note.incidentType === 'MZ' ? (
              <>
                <SubSectionBox title="Wielkość miejscowego zagrożenia">
                  <Chips
                    values={kdrParserConfig.mzSizes}
                    selected={note.wielkoscMz ? [note.wielkoscMz] : []}
                    onToggle={(value) => setField('wielkoscMz', note.wielkoscMz === value ? '' : value)}
                  />
                </SubSectionBox>
                <CollapsibleSection
                  title="Podrodzaj MZ"
                  selectedCount={note.podrodzajeMz.length}
                  selectedPreview={note.podrodzajeMz}
                >
                  <NumberedChecklist
                    items={SWD_PODRODZAJE_MZ}
                    selected={note.podrodzajeMz}
                    onToggle={(value) => toggleArray('podrodzajeMz', value)}
                  />
                </CollapsibleSection>
              </>
            ) : null}
          </Card>

          {/* 5. Adres (+ AUTO pobierające adres oraz warunki atmosferyczne do pkt 33.4) */}
          <Card title="5. Adres">
            <View style={styles.addressRow}>
              <View style={{ flex: 1 }}>
                <Field field="adres" dictationLabel="5. Adres" placeholder="Miejscowość, ulica, nr domu..." noBottomMargin />
              </View>
              <TouchableOpacity
                onPress={getLocationAndWeather}
                disabled={gettingLocation}
                style={[styles.autoButton, { backgroundColor: colors.primary }]}
              >
                {gettingLocation ? <ActivityIndicator color="#fff" /> : <Text style={styles.autoText}>AUTO</Text>}
              </TouchableOpacity>
            </View>
            <Text style={[styles.helperCaption, { color: colors.textSecondary }]}>
              Przycisk AUTO pobiera również pogodę do pkt 33.4 (Warunki atmosferyczne).
            </Text>
          </Card>

          {/* 6. Obiekt */}
          <Card title="6. Obiekt">
            <Field field="obiekt" dictationLabel="6. Obiekt" placeholder="np. budynek mieszkalny, pojazd osobowy..." autoGrow noBottomMargin />
          </Card>

          {/* 7. Właściciel lub użytkownik */}
          <Card title="7. Właściciel lub użytkownik">
            <Field field="wlasciciel" dictationLabel="7. Właściciel" placeholder="Właściciel, użytkownik lub zarządca..." autoGrow noBottomMargin />
          </Card>

          {/* 14. W działaniach udział brało */}
          <Card title="14. W działaniach udział brało">
            <SubSectionBox title="Jednostki ochr. ppoż.">
              <UnitCounterRows
                names={SWD_JOP_UNITS}
                vehicles={note.jopPojazdy || {}}
                persons={note.jopOsoby || {}}
                vehiclesLabel="Pojazdy"
                onChange={changeJopCount}
              />
            </SubSectionBox>

            <CollapsibleSection
              title="Pozostałe podmioty"
              selectedCount={activePodmiotyPreview.length}
              selectedPreview={activePodmiotyPreview}
            >
              <UnitCounterRows
                names={SWD_POZOSTALE_PODMIOTY}
                vehicles={note.pozostalePodmioty || {}}
                persons={note.pozostalePodmiotyOsoby || {}}
                vehiclesLabel="Pojazdy / Statki"
                onChange={changePodmiotCount}
              />
            </CollapsibleSection>
          </Card>

          {note.incidentType !== 'AF' ? (
            <>
          {/* 16. Rodzaj prowadzonych działań (1–44, rozwijane) */}
          <CollapsibleSection
            title="16. Rodzaj prowadzonych działań"
            selectedCount={note.prowadzonoDzialania.length}
            selectedPreview={note.prowadzonoDzialania}
          >
            <NumberedChecklist
              items={SWD_DZIALANIA}
              selected={note.prowadzonoDzialania}
              onToggle={(value) => toggleArray('prowadzonoDzialania', value)}
              searchable
              searchPlaceholder="Szukaj działania (np. 27, drzew, RKO)..."
            />
          </CollapsibleSection>

          {/* 17. Działania ratownicze prowadzono z użyciem sprzętu (1–31, rozwijane) */}
          <CollapsibleSection
            title="17. Działania ratownicze prowadzono z użyciem sprzętu"
            selectedCount={note.uzytySprzet.length}
            selectedPreview={note.uzytySprzet}
          >
            <NumberedChecklist
              items={SWD_SPRZET}
              selected={note.uzytySprzet}
              onToggle={(value) => toggleArray('uzytySprzet', value)}
              searchable
              searchPlaceholder="Szukaj sprzętu (np. 13, pomp, pił)..."
            />
          </CollapsibleSection>

          {/* 18. Miejsce prowadzenia działań (1–11, rozwijane) */}
          <CollapsibleSection
            title="18. Miejsce prowadzenia działań"
            selectedCount={note.miejscaDzialan.length}
            selectedPreview={note.miejscaDzialan}
          >
            <NumberedChecklist
              items={SWD_MIEJSCA}
              selected={note.miejscaDzialan}
              onToggle={(value) => toggleArray('miejscaDzialan', value)}
            />
          </CollapsibleSection>

          {/* 19. Użyte środki, zaopatrzenie wodne (rozwijane) */}
          <CollapsibleSection
            title="19. Użyte środki, zaopatrzenie wodne"
            selectedCount={section19Preview.length}
            selectedPreview={section19Preview}
          >
            <SubSectionBox title="Podano prądów">
              <NumericStepperField
                label="Wody"
                field="pradyWody"
                onAfterChange={(val) => syncStreamsTotal('pradyWody', val)}
              />
              <NumericStepperField
                label="Proszku"
                field="pradyProszku"
                onAfterChange={(val) => syncStreamsTotal('pradyProszku', val)}
              />
              <NumericStepperField
                label="Piany"
                field="pradyPiany"
                onAfterChange={(val) => syncStreamsTotal('pradyPiany', val)}
              />
            </SubSectionBox>

            <SubSectionBox title="Zużyto">
              <NumericStepperField
                label="Wody (m³)"
                field="zuzycieWody"
                step={1}
                decimals={3}
                placeholder="0,000"
              />
              <NumericStepperField label="Środka pianotwórczego (dm³)" field="zuzyciePiany" />
              <NumericStepperField label="Neutralizatorów (kg)" field="zuzycieNeutralizatorow" />
              <NumericStepperField label="Sorbentów (kg)" field="zuzycieSorbentu" />
            </SubSectionBox>

            <CollapsibleSection
              title="Korzystano z (zaopatrzenie wodne)"
              selectedCount={note.zrodlaWody.length}
              selectedPreview={waterSourcesPreview}
            >
              <Text style={[styles.helperCaptionTop, { color: colors.textSecondary }]}>
                Zaznaczenie źródła automatycznie kopiuje wartość z pola „Zużyto: Wody (m³)”.
              </Text>
              <WaterSourcesEditor
                sources={SWD_ZRODLA_WODY}
                selected={note.zrodlaWody}
                amounts={note.zrodlaWodyIlosc || {}}
                onToggleSource={toggleWaterSource}
                onChangeAmount={changeWaterSourceAmount}
              />
            </CollapsibleSection>
          </CollapsibleSection>

          {/* 20. Nr ONZ substancji */}
          <Card title="20. Nr ONZ substancji">
            <Field field="nrOnz" placeholder="np. 1203 (4 cyfry)" keyboardType="numeric" noBottomMargin />
          </Card>

          {/* 22–23. Medyczne działania ratownicze i Wypadki z ludźmi (rozwijane, na czerwono dopiero gdy wprowadzono wartość) */}
          <CollapsibleSection
            title="22–23. Medyczne działania ratownicze"
            selectedCount={medicalSectionPreview.length}
            selectedPreview={medicalSectionPreview}
          >
            <SubSectionBox title="22. Medyczne działania ratownicze">
              <NumericStepperField label="Na terenie akcji" field="medyczneRazem" />
              <NumericStepperField label="w tym przez strażaków" field="medyczneKpp" />
              <NumericStepperField label="Przekazano jednostkom ochrony zdrowia" field="medycznePrzekazanoZrm" />
              <NumericStepperField label="Ewakuowano ze strefy zagrożenia" field="medyczneEwakuowano" />
            </SubSectionBox>

            <SubSectionBox title="23. Wypadki z ludźmi">
              <AccidentsTable accidents={note.wypadki} onChange={changeAccidentCount} />
            </SubSectionBox>
          </CollapsibleSection>

          {/* 24. Dane osób poszkodowanych */}
          <Card title="24. Dane osób poszkodowanych">
            <VictimsListEditor
              victims={note.poszkodowani || []}
              onAdd={addVictim}
              onUpdate={updateVictim}
              onRemove={removeVictim}
            />
          </Card>

          {/* 25. Wielkość zdarzenia */}
          <Card title="25. Wielkość zdarzenia">
            <NumericStepperField label="Powierzchnia (m²)" field="wielkoscZdarzeniaPowierzchnia" />
            <NumericStepperField label="Kubatura (m³)" field="wielkoscZdarzeniaKubatura" />
          </Card>

          {/* 26. Wielkość obiektu */}
          <Card title="26. Wielkość obiektu">
            <ObjectDimensionsField
              dims={resolvedObjectDimensions}
              manuallyEdited={Boolean(note.manuallyEdited.wielkoscObiektu || note.manuallyEdited.wymiaryObiektu)}
              onChangeDim={updateObjectDimension}
            />
          </Card>

          {/* 27. Straty */}
          <Card title="27. Straty">
            <NumericStepperField label="Ogółem (tys. zł)" field="straty" />
            <NumericStepperField label="W tym budynki (tys. zł)" field="stratyBudynki" />
          </Card>

          {/* 28. Uratowane mienie */}
          <Card title="28. Uratowane mienie">
            <NumericStepperField label="W tys. zł" field="uratowaneMienie" />
          </Card>

          {/* 29. Przypuszczalna przyczyna zdarzenia */}
          <Card title="29. Przypuszczalna przyczyna zdarzenia">
            <Field field="przyczynaOpis" dictationLabel="29. Przyczyna" placeholder="Wpisz przypuszczalną przyczynę zdarzenia..." autoGrow noBottomMargin />
          </Card>

          {/* 30. Dane o obiekcie (Rodzaj budynku, obiektu) */}
          <CollapsibleSection
            title="30. Dane o obiekcie — Rodzaj budynku, obiektu"
            selectedCount={(note.rodzajBudynku || []).length}
            selectedPreview={note.rodzajBudynku || []}
          >
            <NumberedChecklist
              items={SWD_RODZAJ_BUDYNKU}
              selected={note.rodzajBudynku || []}
              onToggle={(value) => toggleArray('rodzajBudynku', value)}
            />
          </CollapsibleSection>

          {/* 31. Kierował działaniami (wielu KDR z przyciskiem + KDR w nagłówku) */}
          <Card
            title="31. Kierował działaniami"
            headerRight={
              <TouchableOpacity
                onPress={addCommanderEntry}
                activeOpacity={0.8}
                style={[styles.addCommanderHeaderBtn, { borderColor: colors.primary }]}
                testID="kdr-add-commander-btn"
              >
                <Text style={[styles.addCommanderBtnText, { color: colors.primary }]}>+ KDR</Text>
              </TouchableOpacity>
            }
          >
            {getNoteCommanders(note).map((commander, index, allCommanders) => {
              const showEntryHeader = allCommanders.length > 1;
              const isLast = index === allCommanders.length - 1;
              return (
                <View
                  key={commander.id || `KDR-${index + 1}`}
                  style={[
                    showEntryHeader && styles.commanderItemBox,
                    showEntryHeader && isLast && styles.noBottomMargin,
                    showEntryHeader && {
                      backgroundColor: colors.background,
                      borderColor: colors.border,
                    },
                  ]}
                >
                  {showEntryHeader ? (
                    <View style={styles.commanderItemHeader}>
                      <Text style={[styles.commanderItemBadge, { color: colors.primary }]}>
                        KDR {index + 1}
                      </Text>
                      <TouchableOpacity
                        onPress={() => removeCommanderEntry(index)}
                        hitSlop={8}
                        style={styles.commanderDeleteBtn}
                        accessibilityLabel={`Usuń KDR ${index + 1}`}
                      >
                        <Ionicons name="trash-outline" size={17} color="#C8102E" />
                      </TouchableOpacity>
                    </View>
                  ) : null}

                  <View style={styles.actionInputRow}>
                    <TextInput
                      value={commander.name}
                      onChangeText={(value) => updateCommanderField(index, 'name', value)}
                      onFocus={() =>
                        registerDictationFocus(
                          {
                            kind: 'commander',
                            index,
                            label: showEntryHeader ? `31. KDR ${index + 1}` : '31. Kierował',
                          },
                          commander.name,
                        )
                      }
                      onSelectionChange={(e) => {
                        const sel = e?.nativeEvent?.selection;
                        if (sel && typeof sel.start === 'number' && typeof sel.end === 'number') {
                          updateDictationSelection(`commander:${index}`, {
                            start: sel.start,
                            end: sel.end,
                          });
                        }
                      }}
                      placeholder="Stopień, imię i nazwisko / kryptonim KDR..."
                      placeholderTextColor={colors.textSecondary}
                      style={[
                        styles.inlineInput,
                        styles.inlineInputText,
                        {
                          color: colors.text,
                          backgroundColor: showEntryHeader ? colors.card : colors.background,
                          borderColor: note.manuallyEdited.kierowalDzialaniami
                            ? colors.primary
                            : colors.border,
                        },
                      ]}
                    />
                    <TouchableOpacity
                      onPress={() => copyKdrCallsignForIndex(index)}
                      style={[styles.inlineActionBtn, { backgroundColor: colors.primary }]}
                      testID={index === 0 ? 'kdr-copy-callsign-btn' : `kdr-copy-callsign-btn-${index}`}
                    >
                      <Text style={styles.inlineActionBtnText}>Auto</Text>
                    </TouchableOpacity>
                  </View>

                  <View style={[styles.actionInputRow, { marginTop: 8 }]}>
                    <Text style={[styles.inlineLabel, { color: colors.textSecondary, minWidth: 82 }]}>
                      Od godziny
                    </Text>
                    <TextInput
                      value={commander.fromTime}
                      onChangeText={(value) =>
                        updateCommanderField(
                          index,
                          'fromTime',
                          formatTimeInputHm(value, commander.fromTime),
                        )
                      }
                      placeholder="HH:MM"
                      placeholderTextColor={colors.textSecondary}
                      keyboardType="number-pad"
                      maxLength={5}
                      style={[
                        styles.inlineInput,
                        {
                          flex: 1,
                          color: colors.text,
                          backgroundColor: showEntryHeader ? colors.card : colors.background,
                          borderColor: note.manuallyEdited.kierowalOdGodziny
                            ? colors.primary
                            : colors.border,
                          textAlign: 'center',
                        },
                      ]}
                    />
                    <TouchableOpacity
                      onPress={() => fetchTimeForCommander(index)}
                      style={[styles.inlineActionBtn, { backgroundColor: '#1565C0' }]}
                      testID={
                        index === 0
                          ? 'kdr-fetch-onscene-time-btn'
                          : `kdr-fetch-onscene-time-btn-${index}`
                      }
                    >
                      <Ionicons name="time-outline" size={15} color="#fff" />
                      <Text style={styles.inlineActionBtnText}>Pobierz</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              );
            })}
          </Card>

          {/* 32. Koordynacja medycznych działań ratowniczych */}
          <Card title="32. Koordynacja medycznych działań ratowniczych">
            <Field
              field="koordynatorMedyczny"
              dictationLabel="32. Koordynacja med."
              placeholder="Stopień, imię i nazwisko (lekarz / pielęgniarka / ratownik medyczny)..."
              autoGrow
              noBottomMargin
            />
          </Card>
            </>
          ) : null}

          {/* 33.2. Przybyli na miejsce zdarzenia */}
          <Card title="33.2. Przybyli na miejsce zdarzenia">
            <Field field="przybyliNaMiejsce" dictationLabel="33.2. Przybyli" placeholder="Wpisz kto przybył na miejsce zdarzenia..." autoGrow noBottomMargin />
          </Card>

          {/* 33.3. Uległo zniszczeniu lub spaleniu */}
          <Card title="33.3. Uległo zniszczeniu lub spaleniu">
            <Field field="ulegloZniszczeniu" dictationLabel="33.3. Zniszczenia" placeholder="Wpisz co uległo zniszczeniu lub spaleniu..." autoGrow noBottomMargin />
          </Card>

          {/* 33.4. Warunki atmosferyczne */}
          <Card title="33.4. Warunki atmosferyczne">
            <Field field="pogoda" dictationLabel="33.4. Pogoda" placeholder="Wstawiane automatycznie z AUTO (pkt 5) lub wpisz ręcznie..." autoGrow noBottomMargin />
          </Card>

          {/* 33.5. Przekazanie miejsca zdarzenia */}
          <Card title="33.5. Przekazanie miejsca zdarzenia">
            <Field
              field="przekazanieMiejsca"
              dictationLabel="33.5. Przekazanie"
              placeholder="Komu przekazano, godzina, wnioski i uwagi z przebiegu działań..."
              autoGrow
              noBottomMargin
            />
          </Card>

          {/* 33.6. Obsada */}
          <Card title="33.6. Obsada">
            <View style={styles.inlineFieldWrap}>
              <Text style={[styles.inlineLabel, styles.crewLabel, { color: colors.textSecondary }]}>Dowódca</Text>
              <TextInput
                value={note.obsada?.dowodca || ''}
                onChangeText={(value) => updateCrewField('dowodca', value)}
                onFocus={() =>
                  registerDictationFocus(
                    { kind: 'crew', field: 'dowodca', label: '33.6. Dowódca' },
                    note.obsada?.dowodca || '',
                  )
                }
                onSelectionChange={(e) => {
                  const sel = e?.nativeEvent?.selection;
                  if (sel && typeof sel.start === 'number' && typeof sel.end === 'number') {
                    updateDictationSelection('crew:dowodca', { start: sel.start, end: sel.end });
                  }
                }}
                placeholder="Wpisz dowódcę..."
                placeholderTextColor={colors.textSecondary}
                style={[
                  styles.inlineInput,
                  styles.inlineInputText,
                  {
                    color: colors.text,
                    backgroundColor: colors.background,
                    borderColor: note.manuallyEdited.obsada ? colors.primary : colors.border,
                  },
                ]}
              />
              <TouchableOpacity
                onPress={() => setCrewPickerRole('dowodca')}
                activeOpacity={0.8}
                style={[styles.crewAddBtn, { backgroundColor: colors.primary }]}
                accessibilityLabel="Wybierz dowódcę z bazy"
                testID="kdr-crew-add-dowodca-btn"
              >
                <Ionicons name="add" size={20} color="#FFFFFF" />
              </TouchableOpacity>
            </View>

            <View style={styles.inlineFieldWrap}>
              <Text style={[styles.inlineLabel, styles.crewLabel, { color: colors.textSecondary }]}>Kierowca</Text>
              <TextInput
                value={note.obsada?.kierowca || ''}
                onChangeText={(value) => updateCrewField('kierowca', value)}
                onFocus={() =>
                  registerDictationFocus(
                    { kind: 'crew', field: 'kierowca', label: '33.6. Kierowca' },
                    note.obsada?.kierowca || '',
                  )
                }
                onSelectionChange={(e) => {
                  const sel = e?.nativeEvent?.selection;
                  if (sel && typeof sel.start === 'number' && typeof sel.end === 'number') {
                    updateDictationSelection('crew:kierowca', { start: sel.start, end: sel.end });
                  }
                }}
                placeholder="Wpisz kierowcę..."
                placeholderTextColor={colors.textSecondary}
                style={[
                  styles.inlineInput,
                  styles.inlineInputText,
                  {
                    color: colors.text,
                    backgroundColor: colors.background,
                    borderColor: note.manuallyEdited.obsada ? colors.primary : colors.border,
                  },
                ]}
              />
              <TouchableOpacity
                onPress={() => setCrewPickerRole('kierowca')}
                activeOpacity={0.8}
                style={[styles.crewAddBtn, { backgroundColor: colors.primary }]}
                accessibilityLabel="Wybierz kierowcę z bazy"
                testID="kdr-crew-add-kierowca-btn"
              >
                <Ionicons name="add" size={20} color="#FFFFFF" />
              </TouchableOpacity>
            </View>

            <View style={styles.fieldWrap}>
              <Text style={[styles.label, { color: colors.textSecondary }]}>Ratownicy</Text>
              <View style={styles.crewRescuersRow}>
                <TextInput
                  value={note.obsada?.ratownicy || ''}
                  onChangeText={(value) => updateCrewField('ratownicy', value)}
                  onFocus={() =>
                    registerDictationFocus(
                      { kind: 'crew', field: 'ratownicy', label: '33.6. Ratownicy' },
                      note.obsada?.ratownicy || '',
                    )
                  }
                  onSelectionChange={(e) => {
                    const sel = e?.nativeEvent?.selection;
                    if (sel && typeof sel.start === 'number' && typeof sel.end === 'number') {
                      updateDictationSelection('crew:ratownicy', { start: sel.start, end: sel.end });
                    }
                  }}
                  placeholder="Wpisz ratowników biorących udział w działaniach..."
                  placeholderTextColor={colors.textSecondary}
                  multiline
                  style={[
                    styles.autoGrowInput,
                    styles.crewRescuersInput,
                    {
                      color: colors.text,
                      backgroundColor: colors.background,
                      borderColor: note.manuallyEdited.obsada ? colors.primary : colors.border,
                    },
                  ]}
                />
                <TouchableOpacity
                  onPress={() => setCrewPickerRole('ratownik')}
                  activeOpacity={0.8}
                  style={[styles.crewAddBtn, { backgroundColor: colors.primary }]}
                  accessibilityLabel="Dodaj ratowników z bazy"
                  testID="kdr-crew-add-ratownicy-btn"
                >
                  <Ionicons name="add" size={20} color="#FFFFFF" />
                </TouchableOpacity>
              </View>
            </View>

            <TouchableOpacity
              onPress={() => handleOpenCrewDatabase(null)}
              activeOpacity={0.8}
              style={[
                styles.crewDbBtn,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
              testID="kdr-crew-database-btn"
            >
              <Ionicons name="people-outline" size={18} color={colors.primary} />
              <Text style={[styles.crewDbBtnText, { color: colors.text }]}>
                Baza ratowników{crewDatabase.length > 0 ? ` (${crewDatabase.length})` : ''}
              </Text>
            </TouchableOpacity>
          </Card>

          <TouchableOpacity
            onPress={handleOpenPcShare}
            activeOpacity={0.85}
            style={[
              styles.pcShareButton,
              {
                backgroundColor: isKdrPcShareActive(pcShareSession) ? '#1565C0' : colors.card,
                borderColor: '#1565C0',
              },
            ]}
            testID="kdr-open-pc-share-btn"
          >
            <Ionicons
              name="desktop-outline"
              size={22}
              color={isKdrPcShareActive(pcShareSession) ? '#FFFFFF' : '#1565C0'}
            />
            <View style={styles.pcShareTextWrap}>
              <Text
                style={[
                  styles.pcShareButtonText,
                  { color: isKdrPcShareActive(pcShareSession) ? '#FFFFFF' : '#1565C0' },
                ]}
              >
                {isKdrPcShareActive(pcShareSession)
                  ? `Udostępniono (PC / KDR): ${formatKdrShareCode(pcShareSession.shareCode)}`
                  : 'Przekaż KDR / Otwórz na PC (www)'}
              </Text>
              {isKdrPcShareActive(pcShareSession) ? (
                <Text style={styles.pcShareButtonSubtext}>
                  Dotknij, aby zobaczyć kod lub zakończyć udostępnianie
                </Text>
              ) : null}
            </View>
          </TouchableOpacity>

          <TouchableOpacity onPress={handleExport} disabled={exporting} style={[styles.exportButton, { backgroundColor: colors.primary }]}>
            {exporting ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <>
                <Ionicons name="document-text" size={22} color="#fff" />
                <Text style={styles.exportButtonText}>Generuj PDF / Plik</Text>
              </>
            )}
          </TouchableOpacity>
        </ScrollView>

        {/* Modal: Szablony opisu (33.1) */}
        <KdrTemplatesModal
          visible={templatesModalVisible}
          onClose={() => setTemplatesModalVisible(false)}
          onInsertTemplate={handleInsertTemplateToOpis}
        />

        {/* Modal: Jednorazowy kod udostępniania notatki na PC (SWD) */}
        <KdrPcShareModal
          visible={pcShareModalVisible}
          session={pcShareSession}
          loading={pcShareLoading}
          error={pcShareError}
          onClose={() => setPcShareModalVisible(false)}
          onGenerateNewCode={handleGenerateNewPcShareCode}
          onStopSharing={() => {
            void handleStopPcShare();
          }}
        />

        {/* Modal: Wybór obsady z bazy (pkt 33.6) */}
        <KdrCrewPickerModal
          visible={crewPickerRole !== null}
          role={crewPickerRole}
          members={crewDatabase}
          crew={{
            dowodca: note.obsada?.dowodca || '',
            kierowca: note.obsada?.kierowca || '',
            ratownicy: note.obsada?.ratownicy || '',
          }}
          onClose={() => setCrewPickerRole(null)}
          onSelectSingle={handleSelectCrewSingle}
          onAddMultiple={handleAddCrewRescuers}
          onOpenDatabase={(role) => handleOpenCrewDatabase(role)}
        />

        {/* Modal: Baza ratowników (pkt 33.6) */}
        <KdrCrewDatabaseModal
          visible={crewDbModalVisible}
          members={crewDatabase}
          initialRole={crewDbInitialRole}
          onMembersChange={setCrewDatabase}
          onClose={() => {
            setCrewDbModalVisible(false);
            setCrewDbInitialRole(null);
          }}
        />

        {/* Modal: Połączenie z SK / KDR + potwierdzenie zmian */}
        <SkConnectionModal
          visible={skModalVisible}
          currentConfig={skConfig}
          hasUnsavedActiveNote={isExistingIncidentRef.current || hasMeaningfulNoteContent(note)}
          onClose={() => setSkModalVisible(false)}
          onBeforeApply={handleBeforeSkApply}
          onCompleted={handleSkConfigCompleted}
        />

        {/* Modal: Zdjęcia z akcji */}
        <Modal
          visible={photosModalVisible}
          transparent
          animationType="fade"
          onRequestClose={() => { setPreviewPhotoIndex(null); setPhotosModalVisible(false); }}
        >
          <Pressable
            style={styles.skModalBackdrop}
            onPress={() => { setPreviewPhotoIndex(null); setPhotosModalVisible(false); }}
          >
            <Pressable
              style={[styles.photosModalCard, { backgroundColor: colors.card, borderColor: colors.border }]}
              onPress={(e) => e.stopPropagation()}
            >
              <View style={styles.skModalHeader}>
                <View style={styles.skModalTitleRow}>
                  <Ionicons name="images" size={20} color={colors.primary} />
                  <Text style={[styles.skModalTitle, { color: colors.text }]}>
                    Zdjęcia z akcji ({note.photos.length}/20)
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={() => { setPreviewPhotoIndex(null); setPhotosModalVisible(false); }}
                  style={styles.skModalClose}
                >
                  <Ionicons name="close" size={22} color={colors.textSecondary} />
                </TouchableOpacity>
              </View>

              {previewPhotoIndex !== null && note.photos[previewPhotoIndex] ? (
                <View style={styles.photoPreviewBox}>
                  <Image
                    source={{ uri: resolvePhotoDisplayUri(note.photos[previewPhotoIndex]) }}
                    style={styles.photoPreviewImg}
                    resizeMode="contain"
                  />
                  <View style={styles.photoPreviewActions}>
                    <TouchableOpacity
                      onPress={() => setPreviewPhotoIndex(null)}
                      style={[styles.photoPreviewBtn, { borderColor: colors.border }]}
                    >
                      <Ionicons name="grid-outline" size={16} color={colors.text} />
                      <Text style={[styles.photoPreviewBtnText, { color: colors.text }]}>Miniatury</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => confirmRemovePhoto(previewPhotoIndex)}
                      style={[styles.photoPreviewBtn, { backgroundColor: '#C8102E', borderColor: '#C8102E' }]}
                    >
                      <Ionicons name="trash-outline" size={16} color="#fff" />
                      <Text style={[styles.photoPreviewBtnText, { color: '#fff' }]}>Usuń</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ) : note.photos.length === 0 ? (
                <View style={[styles.photosEmptyBox, { backgroundColor: colors.background, borderColor: colors.border }]}>
                  <Ionicons name="images-outline" size={40} color={colors.textSecondary} />
                  <Text style={[styles.photosEmptyText, { color: colors.textSecondary }]}>
                    Brak dodanych zdjęć. Wybierz zdjęcia z galerii lub zrób nowe aparatem.
                  </Text>
                </View>
              ) : (
                <ScrollView style={styles.photosGridScroll} contentContainerStyle={styles.photosGrid}>
                  {note.photos.map((photoUri, index) => (
                    <View key={`${photoUri}-${index}`} style={[styles.photoThumbWrap, { borderColor: colors.border }]}>
                      <TouchableOpacity
                        onPress={() => setPreviewPhotoIndex(index)}
                        activeOpacity={0.85}
                        style={styles.photoThumbTouch}
                      >
                        <Image
                          source={{ uri: resolvePhotoDisplayUri(photoUri) }}
                          style={styles.photoThumbImg}
                          resizeMode="cover"
                        />
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => confirmRemovePhoto(index)}
                        style={styles.photoDeleteBtn}
                        hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                      >
                        <Ionicons name="trash-outline" size={14} color="#fff" />
                      </TouchableOpacity>
                    </View>
                  ))}
                </ScrollView>
              )}

              <View style={styles.photosModalFooter}>
                <TouchableOpacity
                  onPress={() => addPhoto(false)}
                  disabled={note.photos.length >= 20}
                  style={[
                    styles.photosFooterBtn,
                    { backgroundColor: colors.primary, opacity: note.photos.length >= 20 ? 0.5 : 1 },
                  ]}
                >
                  <Ionicons name="images-outline" size={18} color="#fff" />
                  <Text style={styles.photosFooterPrimaryText}>Wybierz z galerii</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => addPhoto(true)}
                  disabled={note.photos.length >= 20}
                  style={[
                    styles.photosFooterBtn,
                    styles.photosFooterSecondary,
                    { borderColor: colors.border, opacity: note.photos.length >= 20 ? 0.5 : 1 },
                  ]}
                >
                  <Ionicons name="camera-outline" size={18} color={colors.text} />
                  <Text style={[styles.photosFooterSecondaryText, { color: colors.text }]}>Aparat</Text>
                </TouchableOpacity>
              </View>
            </Pressable>
          </Pressable>
        </Modal>

        {/* Modal: Edycja godziny etapu akcji */}
        <Modal
          visible={Boolean(timeModalStage)}
          transparent
          animationType="fade"
          onRequestClose={() => setTimeModalStage(null)}
        >
          <Pressable style={styles.skModalBackdrop} onPress={() => setTimeModalStage(null)}>
            <Pressable
              style={[styles.skModalCard, { backgroundColor: colors.card, borderColor: colors.border }]}
              onPress={(e) => e.stopPropagation()}
            >
              <View style={styles.skModalHeader}>
                <View style={styles.skModalTitleRow}>
                  <Ionicons name="time-outline" size={20} color={colors.primary} />
                  <Text style={[styles.skModalTitle, { color: colors.text }]}>
                    {timeModalStep === 'choice'
                      ? `Zmiana godziny · ${timeModalStage?.label || ''}`
                      : `Wybierz godzinę · ${timeModalStage?.label || ''}`}
                  </Text>
                </View>
                <TouchableOpacity onPress={() => setTimeModalStage(null)} style={styles.skModalClose}>
                  <Ionicons name="close" size={22} color={colors.textSecondary} />
                </TouchableOpacity>
              </View>

              {timeModalStep === 'choice' ? (
                <>
                  <Text style={[styles.timeModalInfo, { color: colors.textSecondary }]}>
                    Zapisana godzina:{' '}
                    <Text style={[styles.timeModalInfoStrong, { color: colors.text }]}>
                      {timeModalStage ? note.czasyZdarzenia?.[timeModalStage.key] || '—' : '—'}
                    </Text>
                    {'\n'}Czy chcesz zaktualizować godzinę dla tego etapu?
                  </Text>
                  <View style={styles.skModalActions}>
                    <TouchableOpacity
                      onPress={handleUseCurrentTimeInModal}
                      style={[styles.skModalBtn, { backgroundColor: colors.primary }]}
                    >
                      <Text style={styles.skModalSaveText}>Aktualna godzina</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => setTimeModalStep('picker')}
                      style={[styles.skModalBtn, styles.skModalCancelBtn, { borderColor: colors.primary }]}
                    >
                      <Text style={[styles.skModalCancelText, { color: colors.primary }]}>Wprowadź</Text>
                    </TouchableOpacity>
                  </View>
                </>
              ) : (
                <>
                  <View style={[styles.timePreviewBox, { backgroundColor: colors.background, borderColor: colors.border }]}>
                    <Text style={[styles.timePreviewText, { color: colors.text }]}>
                      {String(pickerHour).padStart(2, '0')}:{String(pickerMinute).padStart(2, '0')}
                    </Text>
                  </View>
                  <View style={styles.timePickerColumns}>
                    <View style={styles.timePickerCol}>
                      <Text style={[styles.timePickerColTitle, { color: colors.textSecondary }]}>Godzina</Text>
                      <ScrollView style={[styles.timePickerScroll, { borderColor: colors.border, backgroundColor: colors.background }]}>
                        {HOURS_LIST.map((h) => {
                          const active = h === pickerHour;
                          return (
                            <TouchableOpacity
                              key={h}
                              onPress={() => setPickerHour(h)}
                              style={[styles.timePickerItem, active && { backgroundColor: colors.primary }]}
                            >
                              <Text style={[styles.timePickerItemText, { color: active ? '#fff' : colors.text }]}>
                                {String(h).padStart(2, '0')}
                              </Text>
                            </TouchableOpacity>
                          );
                        })}
                      </ScrollView>
                    </View>
                    <View style={styles.timePickerCol}>
                      <Text style={[styles.timePickerColTitle, { color: colors.textSecondary }]}>Minuta</Text>
                      <ScrollView style={[styles.timePickerScroll, { borderColor: colors.border, backgroundColor: colors.background }]}>
                        {MINUTES_LIST.map((m) => {
                          const active = m === pickerMinute;
                          return (
                            <TouchableOpacity
                              key={m}
                              onPress={() => setPickerMinute(m)}
                              style={[styles.timePickerItem, active && { backgroundColor: colors.primary }]}
                            >
                              <Text style={[styles.timePickerItemText, { color: active ? '#fff' : colors.text }]}>
                                {String(m).padStart(2, '0')}
                              </Text>
                            </TouchableOpacity>
                          );
                        })}
                      </ScrollView>
                    </View>
                  </View>
                  <View style={styles.skModalActions}>
                    <TouchableOpacity
                      onPress={() => setTimeModalStage(null)}
                      style={[styles.skModalBtn, styles.skModalCancelBtn, { borderColor: colors.border }]}
                    >
                      <Text style={[styles.skModalCancelText, { color: colors.text }]}>Anuluj</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={handleSaveManualTime}
                      style={[styles.skModalBtn, { backgroundColor: colors.primary }]}
                    >
                      <Text style={styles.skModalSaveText}>Zapisz</Text>
                    </TouchableOpacity>
                  </View>
                </>
              )}
            </Pressable>
          </Pressable>
        </Modal>
      </SafeAreaView>
    </KdrFormContext.Provider>
  );
};

export default KdrScreen;

const styles = StyleSheet.create({
  container: { flex: 1 },
  appBar: { minHeight: 68, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 6, paddingVertical: 6, gap: 4 },
  appBarButton: { width: 38, height: 42, alignItems: 'center', justifyContent: 'center' },
  photoControls: { flexDirection: 'row', alignItems: 'center' },
  skHeaderWrap: { flex: 1, flexDirection: 'row', alignItems: 'center', marginRight: 10 },
  skHeaderPill: {
    alignSelf: 'flex-start',
    maxWidth: '94%',
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderColor: 'rgba(255,255,255,0.42)',
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  skHeaderTopRow: { flexDirection: 'row', alignItems: 'center', gap: 5, maxWidth: '100%' },
  skHeaderMainText: { flexShrink: 1, color: '#fff', fontSize: 14, fontWeight: '800' },
  skHeaderBottomRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 },
  syncStatusBadge: { backgroundColor: 'rgba(0,0,0,0.28)', borderRadius: 6, paddingHorizontal: 7, paddingVertical: 2 },
  syncStatusText: { fontSize: 11, fontWeight: '800', letterSpacing: 0.2 },
  skConfigureHint: { color: 'rgba(255,255,255,0.88)', fontSize: 11, fontWeight: '600', flexShrink: 1 },
  stickyDictation: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderBottomWidth: 1,
  },
  stickyDictationButtonsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  compactDictation: {
    width: 140,
    height: 40,
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  compactTemplateBtn: {
    width: 140,
    height: 40,
    borderRadius: 10,
    borderWidth: 1.5,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  templateBtnText: { fontSize: 15, fontWeight: '800' },
  dictationTargetChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    maxWidth: '92%',
  },
  dictationTargetText: { fontSize: 12, fontWeight: '700', flexShrink: 1 },
  dictationText: { color: '#fff', fontSize: 16, fontWeight: '800' },
  scroll: { flex: 1 },
  content: { padding: 12, paddingBottom: 28 },
  card: { borderWidth: 1, borderRadius: 14, padding: 13, marginBottom: 10 },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 10,
  },
  cardTitle: { fontSize: 15.5, fontWeight: '800', marginBottom: 10 },
  cardTitleInRow: { flex: 1, marginBottom: 0 },
  fieldWrap: { marginBottom: 10 },
  noBottomMargin: { marginBottom: 0 },
  label: { fontSize: 13, fontWeight: '700', marginBottom: 5 },
  input: { borderWidth: 1, borderRadius: 9, minHeight: 44, paddingHorizontal: 12, paddingVertical: 9, fontSize: 14.5 },
  textArea: { minHeight: 82, textAlignVertical: 'top' },
  autoGrowInput: { borderWidth: 1, borderRadius: 9, minHeight: 40, paddingHorizontal: 10, paddingVertical: 9, fontSize: 14, lineHeight: 20, textAlignVertical: 'center' },
  inlineFieldWrap: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 8 },
  inlineLabel: { fontSize: 13, fontWeight: '700', lineHeight: 17 },
  inlineLabelText: { width: '43%' },
  inlineLabelWide: { width: '27%', minWidth: 74 },
  inlineLabelNumeric: { flex: 1 },
  inlineLabelCompact: { minWidth: 48 },
  crewLabel: { width: 78 },
  crewAddBtn: {
    width: 38,
    height: 40,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  crewRescuersRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  crewRescuersInput: {
    flex: 1,
  },
  crewDbBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 40,
    borderRadius: 10,
    borderWidth: 1,
    marginTop: 2,
  },
  crewDbBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  categoryBox: { borderWidth: 1, borderRadius: 10, padding: 10, marginBottom: 8 },
  categoryTitle: { fontSize: 12.5, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.3, marginBottom: 8 },
  inlineInput: { borderWidth: 1, borderRadius: 9, minHeight: 40, paddingHorizontal: 10, paddingVertical: 7, fontSize: 14 },
  inlineInputText: { flex: 1 },
  inlineInputNumeric: { width: 88, textAlign: 'center' },
  helperCaption: { fontSize: 11.5, marginTop: 6, fontStyle: 'italic' },
  helperCaptionTop: { fontSize: 11.5, marginBottom: 8, fontStyle: 'italic' },
  actionInputRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  inlineActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    height: 40,
    paddingHorizontal: 11,
    borderRadius: 9,
  },
  inlineActionBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  commanderItemBox: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 10,
    marginBottom: 10,
  },
  commanderItemHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  commanderItemBadge: {
    fontSize: 12,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  commanderDeleteBtn: {
    padding: 2,
  },
  addCommanderHeaderBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addCommanderBtnText: {
    fontSize: 12.5,
    fontWeight: '800',
  },
  pcShareButton: {
    minHeight: 52,
    borderRadius: 12,
    borderWidth: 1.5,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginTop: 6,
    marginBottom: 4,
  },
  pcShareTextWrap: {
    alignItems: 'center',
  },
  pcShareButtonText: {
    fontSize: 15,
    fontWeight: '800',
  },
  pcShareButtonSubtext: {
    color: 'rgba(255,255,255,0.88)',
    fontSize: 11,
    fontWeight: '600',
    marginTop: 2,
  },
  exportButton: { height: 52, borderRadius: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 6, marginBottom: 12 },
  exportButtonText: { color: '#fff', fontSize: 16, fontWeight: '800' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  chip: { borderWidth: 1, borderRadius: 18, paddingHorizontal: 11, paddingVertical: 8 },
  chipText: { fontSize: 12.5, fontWeight: '700' },
  photoBadge: { position: 'absolute', right: 0, top: 2, width: 18, height: 18, borderRadius: 9, backgroundColor: '#FFD700', alignItems: 'center', justifyContent: 'center' },
  photoBadgeText: { fontSize: 11, fontWeight: '800', color: '#222' },
  addressRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  autoButton: { width: 62, height: 40, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  autoText: { color: '#fff', fontWeight: '800', fontSize: 13 },
  segmented: { flexDirection: 'row', borderWidth: 1, borderRadius: 10, padding: 3, marginBottom: 10 },
  segment: { flex: 1, minHeight: 42, borderRadius: 8, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  stepperButton: { width: 28, height: 28, borderRadius: 7, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  fieldStepperRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  stepperInput: { width: 62, height: 34, borderWidth: 1, borderRadius: 8, paddingHorizontal: 6, paddingVertical: 4, fontSize: 14, fontWeight: '700', textAlign: 'center' },
  stepperInputWide: { width: 76 },
  dimsWrap: { marginBottom: 2 },
  dimsRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dimCol: { flex: 1, alignItems: 'center' },
  dimColLabel: { fontSize: 11.5, fontWeight: '700', marginBottom: 4, textAlign: 'center' },
  dimStepperRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 3, width: '100%' },
  dimStepperBtn: { width: 24, height: 30, borderRadius: 6, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  dimStepperInput: { flex: 1, minWidth: 32, height: 30, borderWidth: 1, borderRadius: 7, paddingHorizontal: 2, paddingVertical: 2, fontSize: 13, fontWeight: '700', textAlign: 'center' },
  skWarningBanner: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 9, borderBottomWidth: 1 },
  skWarningText: { flex: 1, fontSize: 12, lineHeight: 16, fontWeight: '600' },
  skWarningAction: { fontSize: 13, fontWeight: '800' },
  skModalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'center', alignItems: 'center', padding: 18 },
  skModalCard: { width: '100%', maxWidth: 420, borderRadius: 16, borderWidth: 1, padding: 16 },
  skModalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  skModalTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  skModalTitle: { fontSize: 18, fontWeight: '800' },
  skModalClose: { padding: 4 },
  skStatusBox: { borderWidth: 1, borderRadius: 10, padding: 10, marginBottom: 12 },
  skStatusLabel: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase', marginBottom: 3 },
  skStatusValue: { fontSize: 13, fontWeight: '700' },
  skModalActions: { flexDirection: 'row', gap: 10, marginTop: 6 },
  skModalBtn: { flex: 1, height: 46, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  skModalCancelBtn: { borderWidth: 1 },
  skModalCancelText: { fontSize: 15, fontWeight: '700' },
  skModalSaveText: { color: '#fff', fontSize: 15, fontWeight: '800' },
  photosModalCard: { width: '100%', maxWidth: 440, maxHeight: '82%', borderRadius: 16, borderWidth: 1, padding: 16 },
  photosEmptyBox: { borderWidth: 1, borderRadius: 12, paddingVertical: 28, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center', gap: 10, marginBottom: 12 },
  photosEmptyText: { fontSize: 13, textAlign: 'center', lineHeight: 18 },
  photosGridScroll: { maxHeight: 320, marginBottom: 12 },
  photosGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  photoThumbWrap: { width: '30.5%', aspectRatio: 1, borderRadius: 10, borderWidth: 1, overflow: 'hidden', position: 'relative' },
  photoThumbTouch: { width: '100%', height: '100%' },
  photoThumbImg: { width: '100%', height: '100%' },
  photoDeleteBtn: { position: 'absolute', top: 5, right: 5, width: 26, height: 26, borderRadius: 13, backgroundColor: 'rgba(200,16,46,0.92)', alignItems: 'center', justifyContent: 'center' },
  photoPreviewBox: { marginBottom: 12 },
  photoPreviewImg: { width: '100%', height: 280, borderRadius: 10, backgroundColor: '#111' },
  photoPreviewActions: { flexDirection: 'row', gap: 10, marginTop: 10 },
  photoPreviewBtn: { flex: 1, height: 40, borderRadius: 9, borderWidth: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  photoPreviewBtnText: { fontSize: 13, fontWeight: '700' },
  photosModalFooter: { flexDirection: 'row', gap: 10 },
  photosFooterBtn: { flex: 1, height: 44, borderRadius: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  photosFooterSecondary: { borderWidth: 1, flex: 0.75 },
  photosFooterPrimaryText: { color: '#fff', fontSize: 14, fontWeight: '800' },
  photosFooterSecondaryText: { fontSize: 14, fontWeight: '700' },
  actionTimesBar: { flexDirection: 'row', alignItems: 'stretch', gap: 4, paddingHorizontal: 8, paddingVertical: 6, borderBottomWidth: 1 },
  actionTimeBtn: { flex: 1, minHeight: 44, borderRadius: 8, paddingHorizontal: 3, paddingVertical: 5, alignItems: 'center', justifyContent: 'center' },
  actionTimeLabel: { color: '#fff', fontSize: 10.5, fontWeight: '800', textAlign: 'center' },
  actionTimeValue: { color: '#fff', fontSize: 12, fontWeight: '900', marginTop: 2 },
  timeModalInfo: { fontSize: 14, lineHeight: 20, marginBottom: 14 },
  timeModalInfoStrong: { fontWeight: '800', fontSize: 16 },
  timePreviewBox: { borderWidth: 1, borderRadius: 10, paddingVertical: 8, alignItems: 'center', marginBottom: 12 },
  timePreviewText: { fontSize: 28, fontWeight: '900', letterSpacing: 1 },
  timePickerColumns: { flexDirection: 'row', gap: 12, marginBottom: 12 },
  timePickerCol: { flex: 1 },
  timePickerColTitle: { fontSize: 12, fontWeight: '700', textAlign: 'center', marginBottom: 6 },
  timePickerScroll: { height: 180, borderWidth: 1, borderRadius: 10 },
  timePickerItem: { paddingVertical: 9, alignItems: 'center', justifyContent: 'center' },
  timePickerItemText: { fontSize: 16, fontWeight: '700' },
});
