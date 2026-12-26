import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, Alert, ActivityIndicator, Platform, Modal, Pressable, Image } from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import { Stack, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import * as ImagePicker from 'expo-image-picker';
import { ExpoSpeechRecognitionModule, useSpeechRecognitionEvent } from 'expo-speech-recognition';
import { useTheme } from '../../src/contexts/ThemeContext';
import { useActionKeepAwake } from '../../src/services/keepAwakeSettings';
import { ActionTimeKey, createEmptyKdrNote, KdrNote, KdrObjectDimensions } from '../../src/types/kdr';
import { kdrParserConfig } from '../../src/config/kdrParserConfig';
import { parseKdrDictation } from '../../src/utils/kdrParser';
import { exportKdrNote } from '../../src/utils/kdrExport';
import { deleteLocalPhoto, resolvePhotoDisplayUri, savePhotoToDisk } from '../../src/utils/localPhotoStorage';
import { fetchWithTimeout } from '../../src/utils/networkTimeout';
import {
  createIncidentId,
  IncidentSyncStatus,
  isSkConfigComplete,
  loadSkConnectionConfig,
  loadStoredIncidents,
  normalizeKdrNote,
  saveSkConnectionConfig,
  saveStoredIncident,
  SkConnectionConfig,
  StoredIncident,
  syncIncidentToSk,
  syncPendingIncidents,
} from '../../src/services/kdrSyncService';

const PODRODZAJE_MZ = ['silne wiatry','opady śniegu','opady deszczu','przybór wód','chemiczne','ekologiczne','radiacyjne','budowlane','infrastruktury komunalnej','komunikacja drogowa','komunikacja kolejowa','komunikacja lotnicza','obszary wodne','medyczne'];
const POZOSTALE_PODMIOTY = ['ZRM','Policja','Pogotowie Energetyczne','Pogotowie Gazowe','Służby Leśne','Straż Gminna/Miejska','Wojsko','WIOŚ','Inne służby pomocnicze'];
const DZIALANIA = ['Podawanie środków gaśniczych w natarciu','Podawanie środków gaśniczych w obronie','Zabezpieczenie miejsca zdarzenia','Wykonanie dostępu do osób','Ewakuacja ludzi','Oddymianie, przewietrzanie','Neutralizacja, sorpcja','Wypompowywanie wody','Wycinanie, usuwanie drzew','Otwieranie pomieszczeń','Rozcinanie, rozginanie konstrukcji','Prace rozbiórkowe','KPP – RKO / masaż serca','KPP – tamowanie krwotoków / opatrunki','KPP – tlenoterapia','KPP – unieruchamianie złamań','KPP – wsparcie psychiczne','KPP – termoizolacja'];
const SPRZET = Object.keys(kdrParserConfig.keywordMaps.sprzet).concat(['Strażackie samochody ratowniczo-gaśnicze','Samochody ratownictwa technicznego','Radiowozy','Łodzie i pontony']);
const MIEJSCA = ['Wewnątrz obiektów w piwnicach','Wewnątrz obiektów na parterze','Wewnątrz obiektów na piętrach 1-3','Wewnątrz obiektów na piętrach 4-7','Wewnątrz obiektów >7','Na dachach, poddaszach','Wewnątrz szybów, kominów, wind','Pod wodą / pod lodem','Pod ziemią / studnie / tunele','W wykopach, na osuwiskach, zawałach','Na wysokości'];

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

const formatDatePl = (date: Date): string =>
  `${String(date.getDate()).padStart(2, '0')}.${String(date.getMonth() + 1).padStart(2, '0')}.${date.getFullYear()}`;

const formatWindDirection = (degrees?: number): string => {
  if (typeof degrees !== 'number' || !Number.isFinite(degrees)) return '';
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  const index = Math.round((((degrees % 360) + 360) % 360) / 45) % 8;
  return dirs[index];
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

const KdrFormContext = React.createContext<{ note: KdrNote; setField: (field: keyof KdrNote, value: any) => void } | null>(null);

const Card = ({ title, children, separated = false }: { title: string; children: React.ReactNode; separated?: boolean }) => {
  const { colors } = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: separated ? colors.primary : colors.border }]}>
      <Text style={[styles.cardTitle, { color: colors.text }]}>{title}</Text>
      {children}
    </View>
  );
};

const Field = ({
  label,
  field,
  multiline = false,
  keyboardType,
  compactLabel = false,
  wideInput = false,
  noBottomMargin = false,
}: {
  label: string;
  field: keyof KdrNote;
  multiline?: boolean;
  keyboardType?: 'numeric';
  compactLabel?: boolean;
  wideInput?: boolean;
  noBottomMargin?: boolean;
}) => {
  const { colors } = useTheme();
  const form = React.useContext(KdrFormContext);
  if (!form) return null;

  const borderColor = form.note.manuallyEdited[field] ? colors.primary : colors.border;

  if (multiline) {
    return (
      <View style={[styles.fieldWrap, noBottomMargin && styles.noBottomMargin]}>
        <Text style={[styles.label, { color: colors.textSecondary }]}>{label}</Text>
        <TextInput
          value={String(form.note[field] ?? '')}
          onChangeText={(value) => form.setField(field, value)}
          placeholder={label}
          placeholderTextColor={colors.textSecondary}
          multiline
          keyboardType={keyboardType}
          style={[styles.input, styles.textArea, { color: colors.text, backgroundColor: colors.background, borderColor }]}
        />
      </View>
    );
  }

  const isNumeric = keyboardType === 'numeric';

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
        value={String(form.note[field] ?? '')}
        onChangeText={(value) => form.setField(field, value)}
        placeholder={isNumeric ? '0' : 'Wpisz...'}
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
}: {
  label: string;
  field: keyof KdrNote;
  step?: number;
}) => {
  const { colors } = useTheme();
  const form = React.useContext(KdrFormContext);
  if (!form) return null;

  const rawValue = String(form.note[field] ?? '');
  const borderColor = form.note.manuallyEdited[field] ? colors.primary : colors.border;

  const adjustValue = (delta: number) => {
    const match = rawValue.replace(',', '.').match(/-?\d+(?:\.\d+)?/);
    const currentNum = match ? Number(match[0]) : 0;
    const base = Number.isFinite(currentNum) ? currentNum : 0;
    const next = Math.max(0, Math.round((base + delta) * 100) / 100);
    form.setField(field, String(next));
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
          onChangeText={(value) => form.setField(field, value)}
          placeholder="0"
          placeholderTextColor={colors.textSecondary}
          keyboardType="numeric"
          style={[
            styles.stepperInput,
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
      <Text style={[styles.label, { color: colors.textSecondary }]}>Wymiary obiektu (m)</Text>
      <View style={styles.dimsRow}>
        {DIMENSION_FIELDS.map((item) => (
          <View key={item.key} style={styles.dimCol}>
            <Text style={[styles.dimColLabel, { color: colors.textSecondary }]}>{item.label}</Text>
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

const Chips = ({ values, selected, onToggle }: { values: string[]; selected: string[]; onToggle: (value: string) => void }) => {
  const { colors } = useTheme();
  return (
    <View style={styles.chips}>
      {values.map((value) => {
        const active = selected.includes(value);
        return (
          <TouchableOpacity key={value} onPress={() => onToggle(value)} style={[styles.chip, { borderColor: active ? colors.primary : colors.border, backgroundColor: active ? colors.primary : colors.background }]}>
            <Text style={[styles.chipText, { color: active ? '#fff' : colors.text }]}>{value}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
};

const CategorySection = ({ title, children }: { title: string; children: React.ReactNode }) => {
  const { colors } = useTheme();
  return (
    <View style={[styles.categoryBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <Text style={[styles.categoryTitle, { color: colors.text }]}>{title}</Text>
      {children}
    </View>
  );
};

const SelectChips = ({ label, values, selected, onChange }: { label: string; values: string[]; selected: string | string[]; onChange: (value: string) => void }) => {
  return (
    <CategorySection title={label}>
      <Chips values={values} selected={Array.isArray(selected) ? selected : selected ? [selected] : []} onToggle={onChange} />
    </CategorySection>
  );
};

const hasMeaningfulNoteContent = (n: KdrNote): boolean => {
  if (n.manuallyEdited && Object.keys(n.manuallyEdited).length > 0) return true;
  if (n.opis?.trim() || n.adres?.trim() || n.pogoda?.trim() || n.obiekt?.trim() || n.wlasciciel?.trim()) return true;
  if (n.dataZdarzenia?.trim() || n.photos?.length > 0) return true;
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
  const [photosModalVisible, setPhotosModalVisible] = useState(false);
  const [previewPhotoIndex, setPreviewPhotoIndex] = useState<number | null>(null);
  const [timeModalStage, setTimeModalStage] = useState<{ key: ActionTimeKey; label: string } | null>(null);
  const [timeModalStep, setTimeModalStep] = useState<'choice' | 'picker'>('choice');
  const [pickerHour, setPickerHour] = useState<number>(new Date().getHours());
  const [pickerMinute, setPickerMinute] = useState<number>(new Date().getMinutes());
  const [draftSkCode, setDraftSkCode] = useState('');
  const [draftKdrName, setDraftKdrName] = useState('');
  const [savingSkConfig, setSavingSkConfig] = useState(false);
  const [incidentId, setIncidentId] = useState('');
  const incidentCreatedAtRef = useRef<number>(Date.now());
  const [syncStatus, setSyncStatus] = useState<IncidentSyncStatus>('pending');
  const [isConnected, setIsConnected] = useState(true);
  const syncTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const localSaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingLocalIncidentRef = useRef<StoredIncident | null>(null);
  const isMountedRef = useRef(true);
  const skConfigured = isSkConfigComplete(skConfig);
  const [note, setNote] = useState<KdrNote>(createEmptyKdrNote());
  const [recognizing, setRecognizing] = useState(false);
  const lastDictationTranscript = useRef('');
  const manualDictationStop = useRef(false);
  const [gettingLocation, setGettingLocation] = useState(false);
  const [exporting, setExporting] = useState(false);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      loadSkConnectionConfig().then((cfg) => {
        if (!active) return;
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

    setNote((current) => {
      const opis = current.opis ? `${current.opis} ${newText}` : newText;
      return parseKdrDictation(opis, { ...current, opis }).note;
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

  const setField = (field: keyof KdrNote, value: any) => markManual(field as string, (current) => ({ ...current, [field]: value }));

  const toggleArray = (field: 'podrodzajeMz' | 'instalacjeOchronne' | 'prowadzonoDzialania' | 'uzytySprzet' | 'miejscaDzialan' | 'zrodlaWody', value: string) => {
    markManual(field, (current) => {
      const list = current[field] as string[];
      return { ...current, [field]: list.includes(value) ? list.filter((item) => item !== value) : [...list, value] };
    });
  };

  const runOpisParser = () => {
    if (!note.opis.trim()) {
      Alert.alert('Auto uzupełnianie', 'Najpierw wpisz lub dyktuj dane opisowe.');
      return;
    }
    setNote((current) => ensureActionDate(parseKdrDictation(current.opis, current).note));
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

  const changePodmiotCount = (name: string, type: 'vehicles' | 'persons', delta: number) => {
    markManual(type === 'vehicles' ? 'pozostalePodmioty' : 'pozostalePodmiotyOsoby', (current) => {
      if (type === 'vehicles') {
        const oldValue = parseInt(current.pozostalePodmioty[name] || '0', 10);
        const nextValue = Math.max(0, (Number.isFinite(oldValue) ? oldValue : 0) + delta);
        return { ...current, pozostalePodmioty: { ...current.pozostalePodmioty, [name]: String(nextValue) } };
      }

      const oldValue = parseInt(current.pozostalePodmiotyOsoby[name] || '0', 10);
      const nextValue = Math.max(0, (Number.isFinite(oldValue) ? oldValue : 0) + delta);
      return { ...current, pozostalePodmiotyOsoby: { ...current.pozostalePodmiotyOsoby, [name]: String(nextValue) } };
    });
  };

  const openSkModal = () => {
    setDraftSkCode(skConfig.skCode);
    setDraftKdrName(skConfig.kdrName);
    setSkModalVisible(true);
  };

  const handleSaveSkConfig = async () => {
    setSavingSkConfig(true);
    try {
      const saved = await saveSkConnectionConfig({
        skCode: draftSkCode,
        kdrName: draftKdrName,
      });
      setSkConfig(saved);
      setSkModalVisible(false);

      if (!isSkConfigComplete(saved)) {
        setSyncStatus('unconfigured');
        Alert.alert(
          'Połączenie z SK',
          'Uzupełnij oba pola (Kod SK oraz Kryptonim / KDR), aby włączyć wysyłanie notatek do Stanowiska Kierowania.',
        );
        return;
      }

      if (incidentId) {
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
        setSyncStatus(status);
        void syncPendingIncidents(saved);
      }
    } catch (error: any) {
      Alert.alert('Połączenie z SK', error?.message || 'Nie udało się zapisać ustawień połączenia z SK.');
    } finally {
      setSavingSkConfig(false);
    }
  };

  useEffect(() => {
    isMountedRef.current = true;
    let mounted = true;
    const initialize = async () => {
      const config = await loadSkConnectionConfig();
      if (!mounted) return;
      setSkConfig(config);
      setSkConfigLoaded(true);

      if (requestedIncidentId) {
        const incidents = await loadStoredIncidents();
        if (!mounted) return;
        const existing = incidents.find((item) => item.incidentId === requestedIncidentId);
        if (existing) {
          const preservedCreatedAt = existing.createdAt || existing.note.createdAt || Date.now();
          incidentCreatedAtRef.current = preservedCreatedAt;
          isExistingIncidentRef.current = true;
          setIncidentId(existing.incidentId);
          setNote({ ...normalizeKdrNote(existing.note), createdAt: preservedCreatedAt });
          setSyncStatus(isSkConfigComplete(config) ? existing.syncStatus : 'unconfigured');
        } else {
          const initialCreatedAt = Date.now();
          incidentCreatedAtRef.current = initialCreatedAt;
          isExistingIncidentRef.current = false;
          setIncidentId(createIncidentId());
          setNote({ ...createEmptyKdrNote(), createdAt: initialCreatedAt });
          setSyncStatus(isSkConfigComplete(config) ? 'pending' : 'unconfigured');
        }
      } else {
        const initialCreatedAt = Date.now();
        incidentCreatedAtRef.current = initialCreatedAt;
        isExistingIncidentRef.current = false;
        setIncidentId(createIncidentId());
        setNote({ ...createEmptyKdrNote(), createdAt: initialCreatedAt });
        setSyncStatus(isSkConfigComplete(config) ? 'pending' : 'unconfigured');
      }
    };
    initialize();
    const unsubscribe = NetInfo.addEventListener((state) => {
      setIsConnected(Boolean(state.isConnected));
      if (state.isConnected) {
        void syncPendingIncidents();
      }
    });
    return () => {
      mounted = false;
      isMountedRef.current = false;
      unsubscribe();
      if (syncTimer.current) clearTimeout(syncTimer.current);
      if (localSaveTimer.current) {
        clearTimeout(localSaveTimer.current);
        localSaveTimer.current = null;
      }
      if (pendingLocalIncidentRef.current) {
        const toFlush = pendingLocalIncidentRef.current;
        pendingLocalIncidentRef.current = null;
        void saveStoredIncident(toFlush);
      }
    };
  }, [requestedIncidentId]);

  useEffect(() => {
    if (!skConfigLoaded || !incidentId) return;
    if (!isExistingIncidentRef.current && !hasMeaningfulNoteContent(note)) {
      return;
    }
    isExistingIncidentRef.current = true;

    const now = Date.now();
    const createdAt = incidentCreatedAtRef.current;
    const nextStatus: IncidentSyncStatus = skConfigured ? 'pending' : 'unconfigured';
    const noteStatus: 'synced' | 'pending' | 'offline' = nextStatus === 'unconfigured' ? 'pending' : nextStatus;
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

    if (syncTimer.current) clearTimeout(syncTimer.current);

    if (!skConfigured) {
      setSyncStatus('unconfigured');
      return;
    }

    syncTimer.current = setTimeout(async () => {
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
    };
  }, [note, skConfig, skConfigLoaded, skConfigured, incidentId]);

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
          `https://api.open-meteo.com/v1/forecast?latitude=${location.coords.latitude}&longitude=${location.coords.longitude}&current=temperature_2m,wind_speed_10m,wind_direction_10m,precipitation&timezone=auto`,
          {},
          10000,
        );
        if (response.ok) {
          const weather = await response.json();
          const windDir = formatWindDirection(weather.current?.wind_direction_10m);
          weatherText = weather.current
            ? `${weather.current.temperature_2m}°C, wiatr ${weather.current.wind_speed_10m} km/h${windDir ? ` ${windDir}` : ''}`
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
          'Brak połączenia z siecią — zapisano współrzędne GPS. Dane pogodowe wymagają dostępu do internetu.',
        );
        return;
      }

      markManual('adres', (current) => ({
        ...current,
        adres: address || current.adres,
        pogoda: weatherText || current.pogoda,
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
    try { await exportKdrNote(note, { kdrDisplayName: skConfig.kdrName }); }
    catch (error: any) { Alert.alert('Eksport PDF', error.message || 'Nie udało się wygenerować dokumentu.'); }
    finally { setExporting(false); }
  };

  return (
    <KdrFormContext.Provider value={{ note, setField }}>
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top','left','right','bottom']}>
        <Stack.Screen options={{ title: 'Notatka z akcji KDR', headerShown: false }} />
        <View style={[styles.appBar, { backgroundColor: colors.primary }]}>
          <TouchableOpacity onPress={() => router.replace('/akcja' as any)} style={styles.appBarButton}><Ionicons name="chevron-back" size={26} color="#fff" /></TouchableOpacity>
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
                <View style={styles.syncStatusBadge}>
                  <Text
                    style={[
                      styles.syncStatusText,
                      { color: skConfigured && isConnected && syncStatus === 'synced' ? '#6FE16F' : '#FFB74D' },
                    ]}
                  >
                    {skConfigured && isConnected && syncStatus === 'synced' ? 'Synchronizacja' : 'Offline'}
                  </Text>
                </View>
                {!skConfigured ? (
                  <Text style={styles.skConfigureHint} numberOfLines={1}>Dotknij, aby ustawić</Text>
                ) : null}
              </View>
            </TouchableOpacity>
          </View>
          <View style={styles.photoControls}>
            <TouchableOpacity onPress={() => router.push('/akcja/historia-akcji' as any)} style={styles.appBarButton}><Ionicons name="book" size={23} color="#fff" /></TouchableOpacity>
            <TouchableOpacity onPress={() => { setPreviewPhotoIndex(null); setPhotosModalVisible(true); }} style={styles.appBarButton}>
              <Ionicons name="images" size={23} color="#fff" />
              {note.photos.length > 0 && <View style={styles.photoBadge}><Text style={styles.photoBadgeText}>{note.photos.length}</Text></View>}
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
                {savedTime ? (
                  <Text style={styles.actionTimeValue}>{savedTime}</Text>
                ) : null}
              </TouchableOpacity>
            );
          })}
        </View>
        <View style={[styles.stickyDictation, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
          <TouchableOpacity onPress={startDictation} style={[styles.compactDictation, { backgroundColor: recognizing ? '#C8102E' : colors.primary }]}>{recognizing ? <ActivityIndicator color="#fff" /> : <Ionicons name="mic" size={20} color="#fff" />}<Text style={styles.dictationText}>{recognizing ? 'Zatrzymaj' : 'Dyktuj'}</Text></TouchableOpacity>
        </View>
        <ScrollView style={styles.scroll} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Card title="1. Dane opisowe i notatka głosowa">
            <View style={styles.fieldWrap}>
              <Text style={[styles.label, { color: colors.textSecondary }]}>Dane opisowe do informacji ze zdarzenia</Text>
              <View style={styles.opisInputWrap}>
                <TextInput
                  value={note.opis}
                  onChangeText={(value) => setField('opis', value)}
                  multiline
                  style={[styles.input, styles.textArea, { color: colors.text, backgroundColor: colors.background, borderColor: note.manuallyEdited.opis ? colors.primary : colors.border }]}
                />
                {!note.opis ? (
                  <Text pointerEvents="none" style={styles.opisPlaceholder}>
                    Dyktuj notatkę używając zwrotów zapisanych identycznie jak w notatce, np. „Powierzchnia zdarzenia 34 m2”. NIE używaj sloganów, np. „paliło się 34 m2”.
                  </Text>
                ) : null}
              </View>
            </View>
            <TouchableOpacity onPress={runOpisParser} style={[styles.autoParseButton, { backgroundColor: colors.primary }]}><Ionicons name="sparkles-outline" size={18} color="#fff" /><Text style={styles.autoParseButtonText}>Auto uzupełnianie z danych opisowych</Text></TouchableOpacity>
          </Card>

          <Card title="2. Lokalizacja, pogoda i rodzaj zdarzenia">
            <View style={[styles.segmented, { borderColor: colors.border }]}>
              {(['POŻAR', 'MZ', 'AF'] as const).map((value) => (
                <TouchableOpacity key={value} onPress={() => setField('incidentType', value)} style={[styles.segment, note.incidentType === value && { backgroundColor: colors.primary }]}>
                  <Text style={{ color: note.incidentType === value ? '#fff' : colors.text, fontWeight: '800', fontSize: 14 }}>{value}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <View style={styles.addressRow}>
              <View style={{ flex: 1 }}>
                <Field label="Adres" field="adres" compactLabel noBottomMargin />
              </View>
              <TouchableOpacity onPress={getLocationAndWeather} disabled={gettingLocation} style={[styles.autoButton, { backgroundColor: colors.primary }]}>
                {gettingLocation ? <ActivityIndicator color="#fff" /> : <Text style={styles.autoText}>AUTO</Text>}
              </TouchableOpacity>
            </View>
            <Field label="Pogoda" field="pogoda" wideInput />
            <Field label="Obiekt" field="obiekt" wideInput />
            <Field label="Właściciel / użytkownik" field="wlasciciel" wideInput />
            {note.incidentType === 'POŻAR' ? (
              <>
                <SelectChips label="Wielkość pożaru" values={kdrParserConfig.fireSizes} selected={note.wielkoscPozaru} onChange={(value) => setField('wielkoscPozaru', value)} />
                <SelectChips label="Rodzaj obiektu" values={kdrParserConfig.fireObjectTypes} selected={note.rodzajObiektuPozar} onChange={(value) => setField('rodzajObiektuPozar', value)} />
                <CategorySection title="Instalacje ochronne w budynku">
                  <Chips values={['Istniejąca','Sprawna','Zadziałała','Korzystano']} selected={note.instalacjeOchronne} onToggle={(value)=>toggleArray('instalacjeOchronne',value)} />
                </CategorySection>
              </>
            ) : note.incidentType === 'MZ' ? (
              <>
                <SelectChips label="Wielkość zagrożenia" values={kdrParserConfig.mzSizes} selected={note.wielkoscMz} onChange={(value) => setField('wielkoscMz', value)} />
                <CategorySection title="Podrodzaj MZ">
                  <Chips values={PODRODZAJE_MZ} selected={note.podrodzajeMz} onToggle={(value)=>toggleArray('podrodzajeMz',value)} />
                </CategorySection>
                {(note.podrodzajeMz.includes('chemiczne') || note.podrodzajeMz.includes('ekologiczne')) && <Field label="Nr ONZ substancji (4 cyfry)" field="nrOnz" keyboardType="numeric" />}
              </>
            ) : null}
          </Card>

          <Card title="3. Działania, pozostałe podmioty i sprzęt">
            <Text style={[styles.label,{color:colors.textSecondary}]}>W działaniach udział brały</Text>
            {POZOSTALE_PODMIOTY.map((name) => (
              <View key={name} style={[styles.podmiotRow, { borderBottomColor: colors.border }]}>
                <Text style={[styles.counterLabel, { color: colors.text }]}>{name}</Text>

                <View style={styles.countGroupsWrap}>
                  <View style={styles.countGroup}>
                    <Text style={[styles.countLabel, { color: colors.textSecondary }]}>Pojazdy</Text>
                    <View style={styles.stepperRow}>
                      <TouchableOpacity onPress={() => changePodmiotCount(name, 'vehicles', -1)} style={[styles.stepperButton, { borderColor: colors.border, backgroundColor: colors.background }]}><Ionicons name="remove" size={16} color={colors.text} /></TouchableOpacity>
                      <Text style={[styles.stepperValue, { color: colors.text }]}>{note.pozostalePodmioty[name] || '0'}</Text>
                      <TouchableOpacity onPress={() => changePodmiotCount(name, 'vehicles', 1)} style={[styles.stepperButton, { borderColor: colors.primary, backgroundColor: colors.primary }]}><Ionicons name="add" size={16} color="#FFFFFF" /></TouchableOpacity>
                    </View>
                  </View>

                  <View style={styles.countGroup}>
                    <Text style={[styles.countLabel, { color: colors.textSecondary }]}>Osoby</Text>
                    <View style={styles.stepperRow}>
                      <TouchableOpacity onPress={() => changePodmiotCount(name, 'persons', -1)} style={[styles.stepperButton, { borderColor: colors.border, backgroundColor: colors.background }]}><Ionicons name="remove" size={16} color={colors.text} /></TouchableOpacity>
                      <Text style={[styles.stepperValue, { color: colors.text }]}>{note.pozostalePodmiotyOsoby[name] || '0'}</Text>
                      <TouchableOpacity onPress={() => changePodmiotCount(name, 'persons', 1)} style={[styles.stepperButton, { borderColor: colors.primary, backgroundColor: colors.primary }]}><Ionicons name="add" size={16} color="#FFFFFF" /></TouchableOpacity>
                    </View>
                  </View>
                </View>
              </View>
            ))}
            <CategorySection title="Rodzaj prowadzonych działań">
              <Chips values={DZIALANIA} selected={note.prowadzonoDzialania} onToggle={(value)=>toggleArray('prowadzonoDzialania',value)} />
            </CategorySection>
            <CategorySection title="Działania prowadzono z użyciem sprzętu">
              <Chips values={SPRZET} selected={note.uzytySprzet} onToggle={(value)=>toggleArray('uzytySprzet',value)} />
            </CategorySection>
            <CategorySection title="Miejsce prowadzenia działań">
              <Chips values={MIEJSCA} selected={note.miejscaDzialan} onToggle={(value)=>toggleArray('miejscaDzialan',value)} />
            </CategorySection>
            <NumericStepperField label="Liczba podanych prądów" field="liczbaPradow" />
            <NumericStepperField label="Zużycie wody (m³)" field="zuzycieWody" />
            <NumericStepperField label="Środek pianotwórczy (l)" field="zuzyciePiany" />
            <NumericStepperField label="Neutralizatory (l)" field="zuzycieNeutralizatorow" />
            <NumericStepperField label="Sorbenty (kg)" field="zuzycieSorbentu" />
            <CategorySection title="Źródła wody">
              <Chips values={['Hydranty zewnętrzne','Zbiorniki naturalne','Zbiorniki sztuczne']} selected={note.zrodlaWody} onToggle={(value)=>toggleArray('zrodlaWody',value)} />
            </CategorySection>
          </Card>

          <Card title="4. Czynności medyczne" separated>
            <NumericStepperField label="Osoby objęte medycznymi działaniami" field="medyczneRazem" />
            <NumericStepperField label="W tym przez strażaków (KPP)" field="medyczneKpp" />
            <NumericStepperField label="Przekazano jednostkom ochrony zdrowia (ZRM)" field="medycznePrzekazanoZrm" />
            <NumericStepperField label="Ewakuowano ze strefy zagrożenia" field="medyczneEwakuowano" />
            <Field label="Koordynacja medyczna (lekarz / pielęgniarka / ratownik)" field="koordynatorMedyczny" />
          </Card>

          <Card title="5. Wielkość, straty i przypuszczalna przyczyna">
            <NumericStepperField label="Powierzchnia zdarzenia (m² / ha)" field="wielkoscZdarzeniaPowierzchnia" />
            <NumericStepperField label="Kubatura zdarzenia (m³)" field="wielkoscZdarzeniaKubatura" />
            <ObjectDimensionsField
              dims={resolvedObjectDimensions}
              manuallyEdited={Boolean(note.manuallyEdited.wielkoscObiektu || note.manuallyEdited.wymiaryObiektu)}
              onChangeDim={updateObjectDimension}
            />
            <NumericStepperField label="Liczba kondygnacji" field="liczbaKondygnacji" />
            <NumericStepperField label="Straty ogółem (tys. zł)" field="straty" />
            <NumericStepperField label="W tym budynki (tys. zł)" field="stratyBudynki" />
            <NumericStepperField label="Uratowane mienie (tys. zł)" field="uratowaneMienie" />
            <Field label="Przypuszczalna przyczyna zdarzenia" field="przyczynaOpis" multiline />
          </Card>

          <TouchableOpacity onPress={handleExport} disabled={exporting} style={[styles.exportButton, { backgroundColor: colors.primary }]}>{exporting ? <ActivityIndicator color="#fff" /> : <><Ionicons name="document-text" size={22} color="#fff" /><Text style={styles.exportButtonText}>Generuj PDF / Plik</Text></>}</TouchableOpacity>
        </ScrollView>

        <Modal
          visible={skModalVisible}
          transparent
          animationType="fade"
          onRequestClose={() => setSkModalVisible(false)}
        >
          <Pressable style={styles.skModalBackdrop} onPress={() => setSkModalVisible(false)}>
            <Pressable
              style={[styles.skModalCard, { backgroundColor: colors.card, borderColor: colors.border }]}
              onPress={(e) => e.stopPropagation()}
            >
              <View style={styles.skModalHeader}>
                <View style={styles.skModalTitleRow}>
                  <Ionicons name="radio" size={20} color={colors.primary} />
                  <Text style={[styles.skModalTitle, { color: colors.text }]}>Połączenie z SK</Text>
                </View>
                <TouchableOpacity onPress={() => setSkModalVisible(false)} style={styles.skModalClose}>
                  <Ionicons name="close" size={22} color={colors.textSecondary} />
                </TouchableOpacity>
              </View>

              <View style={[styles.skStatusBox, { backgroundColor: colors.background, borderColor: colors.border }]}>
                <Text style={[styles.skStatusLabel, { color: colors.textSecondary }]}>Aktualny status</Text>
                <Text style={[styles.skStatusValue, { color: skConfigured ? colors.text : '#F57C00' }]}>
                  {skConfigured
                    ? `SK: ${skConfig.skCode} | ${skConfig.kdrName}`
                    : 'Nie skonfigurowano — dane zapisywane tylko lokalnie'}
                </Text>
              </View>

              <View style={styles.fieldWrap}>
                <Text style={[styles.label, { color: colors.textSecondary }]}>Kod SK / Powiatu</Text>
                <TextInput
                  value={draftSkCode}
                  onChangeText={(value) => setDraftSkCode(value.toUpperCase())}
                  placeholder="np. SKKP-433-10"
                  placeholderTextColor={colors.textSecondary}
                  autoCapitalize="characters"
                  autoCorrect={false}
                  style={[styles.input, { color: colors.text, backgroundColor: colors.background, borderColor: colors.border }]}
                />
              </View>

              <View style={styles.fieldWrap}>
                <Text style={[styles.label, { color: colors.textSecondary }]}>Kryptonim / KDR</Text>
                <TextInput
                  value={draftKdrName}
                  onChangeText={setDraftKdrName}
                  placeholder="np. 433-21 lub 431-21 - asp. Kowalski"
                  placeholderTextColor={colors.textSecondary}
                  autoCorrect={false}
                  style={[styles.input, { color: colors.text, backgroundColor: colors.background, borderColor: colors.border }]}
                />
              </View>

              <View style={styles.skModalActions}>
                <TouchableOpacity
                  onPress={() => setSkModalVisible(false)}
                  disabled={savingSkConfig}
                  style={[styles.skModalBtn, styles.skModalCancelBtn, { borderColor: colors.border }]}
                >
                  <Text style={[styles.skModalCancelText, { color: colors.text }]}>Anuluj</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={handleSaveSkConfig}
                  disabled={savingSkConfig}
                  style={[styles.skModalBtn, { backgroundColor: colors.primary }]}
                >
                  {savingSkConfig ? (
                    <ActivityIndicator color="#fff" size="small" />
                  ) : (
                    <Text style={styles.skModalSaveText}>Zapisz</Text>
                  )}
                </TouchableOpacity>
              </View>
            </Pressable>
          </Pressable>
        </Modal>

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
  container:{flex:1}, appBar:{minHeight:68,flexDirection:'row',alignItems:'center',paddingHorizontal:6,paddingVertical:6,gap:4}, appBarButton:{width:38,height:42,alignItems:'center',justifyContent:'center'}, photoControls:{flexDirection:'row',alignItems:'center'},
  skHeaderWrap:{flex:1,flexDirection:'row',alignItems:'center',marginRight:10},
  skHeaderPill:{alignSelf:'flex-start',maxWidth:'94%',backgroundColor:'rgba(255,255,255,0.16)',borderColor:'rgba(255,255,255,0.42)',borderWidth:1,borderRadius:10,paddingHorizontal:9,paddingVertical:5},
  skHeaderTopRow:{flexDirection:'row',alignItems:'center',gap:5,maxWidth:'100%'},
  skHeaderMainText:{flexShrink:1,color:'#fff',fontSize:14,fontWeight:'800'},
  skHeaderBottomRow:{flexDirection:'row',alignItems:'center',gap:8,marginTop:4},
  syncStatusBadge:{backgroundColor:'rgba(0,0,0,0.28)',borderRadius:6,paddingHorizontal:7,paddingVertical:2},
  syncStatusText:{fontSize:11,fontWeight:'800',letterSpacing:0.2},
  skConfigureHint:{color:'rgba(255,255,255,0.88)',fontSize:11,fontWeight:'600',flexShrink:1},
  stickyDictation:{alignItems:'center',justifyContent:'center',height:52,borderBottomWidth:1}, compactDictation:{width:150,height:42,borderRadius:10,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:8}, dictationText:{color:'#fff',fontSize:16,fontWeight:'800'}, scroll:{flex:1}, content:{padding:12,paddingBottom:24}, card:{borderWidth:1,borderRadius:14,padding:14,marginBottom:12}, cardTitle:{fontSize:17,fontWeight:'800',marginBottom:12}, feedback:{minHeight:38,borderRadius:8,padding:8,flexDirection:'row',alignItems:'center',gap:6,marginTop:4}, feedbackText:{flex:1,fontSize:12}, autoParseButton:{height:44,borderRadius:9,marginTop:10,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:8}, autoParseButtonText:{color:'#fff',fontSize:14,fontWeight:'800'},
  fieldWrap:{marginBottom:10}, noBottomMargin:{marginBottom:0}, label:{fontSize:13,fontWeight:'700',marginBottom:5}, input:{borderWidth:1,borderRadius:9,minHeight:46,paddingHorizontal:12,paddingVertical:10,fontSize:15}, textArea:{minHeight:90,textAlignVertical:'top'},
  opisInputWrap:{position:'relative'},
  opisPlaceholder:{position:'absolute',top:11,left:13,right:13,color:'#888888',fontStyle:'italic',fontSize:13.5,lineHeight:19},
  inlineFieldWrap:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:10,marginBottom:8},
  inlineLabel:{fontSize:13,fontWeight:'700',lineHeight:17},
  inlineLabelText:{width:'43%'},
  inlineLabelWide:{width:'27%',minWidth:74},
  inlineLabelNumeric:{flex:1},
  inlineLabelCompact:{minWidth:48},
  categoryBox:{borderWidth:1,borderRadius:10,padding:10,marginTop:6,marginBottom:8},
  categoryTitle:{fontSize:13,fontWeight:'800',textTransform:'uppercase',letterSpacing:0.3,marginBottom:8},
  inlineInput:{borderWidth:1,borderRadius:9,minHeight:40,paddingHorizontal:10,paddingVertical:7,fontSize:14},
  inlineInputText:{flex:1},
  inlineInputNumeric:{width:88,textAlign:'center'},
  exportButton:{height:52,borderRadius:12,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:8,marginTop:4,marginBottom:8}, exportButtonText:{color:'#fff',fontSize:16,fontWeight:'800'}, chips:{flexDirection:'row',flexWrap:'wrap',gap:7}, chip:{borderWidth:1,borderRadius:18,paddingHorizontal:10,paddingVertical:8}, chipText:{fontSize:12,fontWeight:'700'}, photoBadge:{position:'absolute',right:0,top:2,width:18,height:18,borderRadius:9,backgroundColor:'#FFD700',alignItems:'center',justifyContent:'center'}, photoBadgeText:{fontSize:11,fontWeight:'800',color:'#222'}, addressRow:{flexDirection:'row',alignItems:'center',gap:8,marginBottom:8}, autoButton:{width:60,height:40,borderRadius:9,alignItems:'center',justifyContent:'center'}, autoText:{color:'#fff',fontWeight:'800',fontSize:13},
  segmented:{flexDirection:'row',borderWidth:1,borderRadius:10,padding:3,marginBottom:12}, segment:{flex:1,minHeight:44,borderRadius:8,alignItems:'center',justifyContent:'center',paddingHorizontal:4},
  counterRow:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',minHeight:42,borderBottomWidth:1,borderBottomColor:'#ddd'}, counterLabel:{flex:1,fontSize:13,fontWeight:'600',paddingRight:4}, counterInput:{width:58,height:38,borderWidth:1,borderRadius:8,textAlign:'center'},
  podmiotRow:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:10,minHeight:46,borderBottomWidth:StyleSheet.hairlineWidth,paddingVertical:7},
  countGroupsWrap:{flexDirection:'row',alignItems:'center',gap:14},
  countGroup:{alignItems:'center'},
  countLabel:{fontSize:11,fontWeight:'600',marginBottom:3,textAlign:'center'},
  stepperRow:{flexDirection:'row',alignItems:'center',justifyContent:'center',gap:6},
  stepperButton:{width:28,height:28,borderRadius:7,borderWidth:1,alignItems:'center',justifyContent:'center'},
  stepperValue:{minWidth:22,textAlign:'center',fontSize:15,fontWeight:'800'},
  fieldStepperRow:{flexDirection:'row',alignItems:'center',gap:5},
  stepperInput:{width:60,height:34,borderWidth:1,borderRadius:8,paddingHorizontal:6,paddingVertical:4,fontSize:14,fontWeight:'700',textAlign:'center'},
  dimsWrap:{marginBottom:10,marginTop:2},
  dimsRow:{flexDirection:'row',alignItems:'center',gap:6},
  dimCol:{flex:1,alignItems:'center'},
  dimColLabel:{fontSize:11,fontWeight:'700',marginBottom:4,textAlign:'center'},
  dimStepperRow:{flexDirection:'row',alignItems:'center',justifyContent:'center',gap:3,width:'100%'},
  dimStepperBtn:{width:24,height:28,borderRadius:6,borderWidth:1,alignItems:'center',justifyContent:'center'},
  dimStepperInput:{flex:1,minWidth:32,height:30,borderWidth:1,borderRadius:7,paddingHorizontal:2,paddingVertical:2,fontSize:13,fontWeight:'700',textAlign:'center'},
  skWarningBanner:{flexDirection:'row',alignItems:'center',gap:8,paddingHorizontal:12,paddingVertical:9,borderBottomWidth:1},
  skWarningText:{flex:1,fontSize:12,lineHeight:16,fontWeight:'600'},
  skWarningAction:{fontSize:13,fontWeight:'800'},
  skModalBackdrop:{flex:1,backgroundColor:'rgba(0,0,0,0.55)',justifyContent:'center',alignItems:'center',padding:18},
  skModalCard:{width:'100%',maxWidth:420,borderRadius:16,borderWidth:1,padding:16},
  skModalHeader:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginBottom:12},
  skModalTitleRow:{flexDirection:'row',alignItems:'center',gap:8},
  skModalTitle:{fontSize:18,fontWeight:'800'},
  skModalClose:{padding:4},
  skStatusBox:{borderWidth:1,borderRadius:10,padding:10,marginBottom:12},
  skStatusLabel:{fontSize:11,fontWeight:'700',textTransform:'uppercase',marginBottom:3},
  skStatusValue:{fontSize:13,fontWeight:'700'},
  skModalActions:{flexDirection:'row',gap:10,marginTop:6},
  skModalBtn:{flex:1,height:46,borderRadius:10,alignItems:'center',justifyContent:'center'},
  skModalCancelBtn:{borderWidth:1},
  skModalCancelText:{fontSize:15,fontWeight:'700'},
  skModalSaveText:{color:'#fff',fontSize:15,fontWeight:'800'},
  photosModalCard:{width:'100%',maxWidth:440,maxHeight:'82%',borderRadius:16,borderWidth:1,padding:16},
  photosEmptyBox:{borderWidth:1,borderRadius:12,paddingVertical:28,paddingHorizontal:16,alignItems:'center',justifyContent:'center',gap:10,marginBottom:12},
  photosEmptyText:{fontSize:13,textAlign:'center',lineHeight:18},
  photosGridScroll:{maxHeight:320,marginBottom:12},
  photosGrid:{flexDirection:'row',flexWrap:'wrap',gap:10},
  photoThumbWrap:{width:'30.5%',aspectRatio:1,borderRadius:10,borderWidth:1,overflow:'hidden',position:'relative'},
  photoThumbTouch:{width:'100%',height:'100%'},
  photoThumbImg:{width:'100%',height:'100%'},
  photoDeleteBtn:{position:'absolute',top:5,right:5,width:26,height:26,borderRadius:13,backgroundColor:'rgba(200,16,46,0.92)',alignItems:'center',justifyContent:'center'},
  photoPreviewBox:{marginBottom:12},
  photoPreviewImg:{width:'100%',height:280,borderRadius:10,backgroundColor:'#111'},
  photoPreviewActions:{flexDirection:'row',gap:10,marginTop:10},
  photoPreviewBtn:{flex:1,height:40,borderRadius:9,borderWidth:1,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:6},
  photoPreviewBtnText:{fontSize:13,fontWeight:'700'},
  photosModalFooter:{flexDirection:'row',gap:10},
  photosFooterBtn:{flex:1,height:44,borderRadius:10,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:6},
  photosFooterSecondary:{borderWidth:1,flex:0.75},
  photosFooterPrimaryText:{color:'#fff',fontSize:14,fontWeight:'800'},
  photosFooterSecondaryText:{fontSize:14,fontWeight:'700'},
  actionTimesBar:{flexDirection:'row',alignItems:'stretch',gap:4,paddingHorizontal:8,paddingVertical:6,borderBottomWidth:1},
  actionTimeBtn:{flex:1,minHeight:44,borderRadius:8,paddingHorizontal:3,paddingVertical:5,alignItems:'center',justifyContent:'center'},
  actionTimeLabel:{color:'#fff',fontSize:10.5,fontWeight:'800',textAlign:'center'},
  actionTimeValue:{color:'#fff',fontSize:12,fontWeight:'900',marginTop:2},
  timeModalInfo:{fontSize:14,lineHeight:20,marginBottom:14},
  timeModalInfoStrong:{fontWeight:'800',fontSize:16},
  timePreviewBox:{borderWidth:1,borderRadius:10,paddingVertical:8,alignItems:'center',marginBottom:12},
  timePreviewText:{fontSize:28,fontWeight:'900',letterSpacing:1},
  timePickerColumns:{flexDirection:'row',gap:12,marginBottom:12},
  timePickerCol:{flex:1},
  timePickerColTitle:{fontSize:12,fontWeight:'700',textAlign:'center',marginBottom:6},
  timePickerScroll:{height:180,borderWidth:1,borderRadius:10},
  timePickerItem:{paddingVertical:9,alignItems:'center',justifyContent:'center'},
  timePickerItemText:{fontSize:16,fontWeight:'700'},
});
