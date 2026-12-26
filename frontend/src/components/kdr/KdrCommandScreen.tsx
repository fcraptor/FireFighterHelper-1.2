import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../contexts/ThemeContext';
import {
  KDR_CMD_HEADER,
  LawPoint,
  PARAGRAPH_21,
  PARAGRAPH_22,
  PARAGRAPH_23,
  PARAGRAPH_24,
  PARAGRAPH_25,
  PARAGRAPH_26,
  PARAGRAPH_27,
  PARAGRAPH_28,
  PARAGRAPH_29,
  PARAGRAPH_30,
} from '../../data/kdrCommandLaw';

const INTERVENTION_BLUE = '#1565C0';
const TACTICAL_GREEN = '#2E7D32';
const STRATEGIC_BROWN = '#6D4C41';
const KDR_RED = '#C8102E';

type LevelTone = 'interwencyjny' | 'taktyczny' | 'strategiczny' | 'neutral';

interface ToneColors {
  bg: string;
  border: string;
  badgeBg: string;
  accent: string;
  heading: string;
}

function getToneColors(
  tone: LevelTone,
  isDark: boolean,
  colors: { surface: string; border: string; text: string },
): ToneColors {
  switch (tone) {
    case 'interwencyjny':
      return {
        bg: isDark ? 'rgba(21, 101, 192, 0.20)' : '#E3F2FD',
        border: isDark ? 'rgba(100, 181, 246, 0.45)' : '#90CAF9',
        badgeBg: INTERVENTION_BLUE,
        accent: isDark ? '#64B5F6' : INTERVENTION_BLUE,
        heading: isDark ? '#90CAF9' : '#0D47A1',
      };
    case 'taktyczny':
      return {
        bg: isDark ? 'rgba(46, 125, 50, 0.20)' : '#E8F5E9',
        border: isDark ? 'rgba(129, 199, 132, 0.45)' : '#A5D6A7',
        badgeBg: TACTICAL_GREEN,
        accent: isDark ? '#81C784' : TACTICAL_GREEN,
        heading: isDark ? '#A5D6A7' : '#1B5E20',
      };
    case 'strategiczny':
      return {
        bg: isDark ? 'rgba(109, 76, 65, 0.28)' : '#EFEBE9',
        border: isDark ? 'rgba(161, 136, 127, 0.5)' : '#BCAAA4',
        badgeBg: STRATEGIC_BROWN,
        accent: isDark ? '#BCAAA4' : STRATEGIC_BROWN,
        heading: isDark ? '#D7CCC8' : '#4E342E',
      };
    case 'neutral':
      return {
        bg: colors.surface,
        border: colors.border,
        badgeBg: KDR_RED,
        accent: KDR_RED,
        heading: colors.text,
      };
  }
}

export function KdrCommandScreen() {
  const { colors, theme } = useTheme();
  const isDark = theme === 'dark';

  const [openSections, setOpenSections] = useState<Record<string, boolean>>({});

  const toggleSection = (id: string) => {
    setOpenSections((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const tones = {
    interwencyjny: getToneColors('interwencyjny', isDark, colors),
    taktyczny: getToneColors('taktyczny', isDark, colors),
    strategiczny: getToneColors('strategiczny', isDark, colors),
    neutral: getToneColors('neutral', isDark, colors),
  };

  return (
    <View style={styles.container}>
      {/* Nagłówek rozdziału */}
      <View
        style={[
          styles.chapterHeaderCard,
          {
            backgroundColor: isDark ? 'rgba(109, 76, 65, 0.24)' : '#EFEBE9',
            borderColor: isDark ? 'rgba(161, 136, 127, 0.45)' : '#BCAAA4',
          },
        ]}
      >
        <Text style={[styles.chapterTag, { color: isDark ? '#D7CCC8' : STRATEGIC_BROWN }]}>
          {KDR_CMD_HEADER.chapter}
        </Text>
        <Text style={[styles.chapterTitle, { color: colors.text }]}>{KDR_CMD_HEADER.title}</Text>
      </View>

      {/* § 21 */}
      <View
        style={[
          styles.card,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <View style={[styles.cardHeader, { borderBottomColor: colors.border }]}>
          <View style={[styles.parBadge, { backgroundColor: KDR_RED }]}>
            <Text style={styles.parBadgeText}>§ 21</Text>
          </View>
          <Text style={[styles.cardHeaderTitle, { color: colors.text }]}>
            Rozpoczęcie i ustanie kierowania
          </Text>
        </View>
        <View style={styles.cardBody}>
          <Text style={[styles.clauseText, { color: colors.text }]}>
            <Text style={styles.boldText}>§ 21. 1. </Text>
            {PARAGRAPH_21.ust1}
          </Text>
          <View style={[styles.divider, { backgroundColor: colors.border }]} />
          <Text style={[styles.clauseText, { color: colors.text }]}>
            <Text style={styles.boldText}>2. </Text>
            {PARAGRAPH_21.ust2Lead}
          </Text>
          <PointList points={PARAGRAPH_21.ust2Points} accent={KDR_RED} colors={colors} />
        </View>
      </View>

      {/* § 22 */}
      <View
        style={[
          styles.card,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <View style={[styles.cardHeader, { borderBottomColor: colors.border }]}>
          <View style={[styles.parBadge, { backgroundColor: KDR_RED }]}>
            <Text style={styles.parBadgeText}>§ 22</Text>
          </View>
          <Text style={[styles.cardHeaderTitle, { color: colors.text }]}>
            Oznakowanie, organizacja działań i CBRNE
          </Text>
        </View>
        <View style={styles.cardBody}>
          <Text style={[styles.clauseText, { color: colors.text }]}>
            <Text style={styles.boldText}>§ 22. 1. </Text>
            {PARAGRAPH_22.ust1}
          </Text>
          <View style={[styles.divider, { backgroundColor: colors.border }]} />
          <Text style={[styles.clauseText, { color: colors.text }]}>
            <Text style={styles.boldText}>2. </Text>
            {PARAGRAPH_22.ust2Lead}
          </Text>
          <PointList points={PARAGRAPH_22.ust2Points} accent={KDR_RED} colors={colors} />
          <View style={[styles.divider, { backgroundColor: colors.border }]} />
          <Text style={[styles.clauseText, { color: colors.text }]}>
            <Text style={styles.boldText}>3. </Text>
            {PARAGRAPH_22.ust3Lead}
          </Text>
          <PointList points={PARAGRAPH_22.ust3Points} accent={KDR_RED} colors={colors} />
          <View style={[styles.divider, { backgroundColor: colors.border }]} />
          <Text style={[styles.clauseText, { color: colors.text }]}>
            <Text style={styles.boldText}>4. </Text>
            {PARAGRAPH_22.ust4}
          </Text>
        </View>
      </View>

      {/* § 23 — Trzy poziomy kierowania (z kolorami: niebieski, zielony, brązowy) */}
      <View
        style={[
          styles.card,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <View style={[styles.cardHeader, { borderBottomColor: colors.border }]}>
          <View style={[styles.parBadge, { backgroundColor: KDR_RED }]}>
            <Text style={styles.parBadgeText}>§ 23</Text>
          </View>
          <Text style={[styles.cardHeaderTitle, { color: colors.text }]}>
            Trzy poziomy kierowania
          </Text>
        </View>
        <View style={styles.cardBody}>
          <Text style={[styles.clauseText, { color: colors.text }]}>
            <Text style={styles.boldText}>§ 23. </Text>
            {PARAGRAPH_23.lead}
          </Text>
          {PARAGRAPH_23.levels.map((item) => {
            const t = tones[item.level];
            return (
              <View
                key={item.level}
                style={[
                  styles.levelHighlightBox,
                  { backgroundColor: t.bg, borderColor: t.border },
                ]}
              >
                <Text style={[styles.clauseText, { color: colors.text }]}>
                  <Text style={[styles.boldText, { color: t.heading }]}>{item.num} </Text>
                  {item.text}
                </Text>
              </View>
            );
          })}
        </View>
      </View>

      {/* SEKCJA ROZWIJANA: PRZEJMOWANIE KIEROWANIA (§ 24, § 25, § 26) */}
      <Text style={[styles.groupHeading, { color: colors.textSecondary }]}>
        PRZEJMOWANIE KIEROWANIA (KLIKNIJ, ABY ROZWINĄĆ)
      </Text>

      {/* § 24 — Przejmowanie kierowania interwencyjnego (lekkie tło niebieskie) */}
      <AccordionLawCard
        badge="§ 24"
        title="Przejmowanie kierowania interwencyjnego"
        tone={tones.interwencyjny}
        expanded={Boolean(openSections.p24)}
        onToggle={() => toggleSection('p24')}
        colors={colors}
      >
        <Text style={[styles.clauseText, { color: colors.text }]}>
          <Text style={styles.boldText}>§ 24. 1. </Text>
          {PARAGRAPH_24.ust1Lead}
        </Text>
        <PointList
          points={PARAGRAPH_24.ust1Points}
          accent={tones.interwencyjny.accent}
          colors={colors}
        />
        <View style={[styles.divider, { backgroundColor: tones.interwencyjny.border }]} />
        <Text style={[styles.clauseText, { color: colors.text }]}>
          <Text style={styles.boldText}>2. </Text>
          {PARAGRAPH_24.ust2}
        </Text>
        <View style={[styles.divider, { backgroundColor: tones.interwencyjny.border }]} />
        <Text style={[styles.clauseText, { color: colors.text }]}>
          <Text style={styles.boldText}>3. </Text>
          {PARAGRAPH_24.ust3}
        </Text>
        <View style={[styles.divider, { backgroundColor: tones.interwencyjny.border }]} />
        <Text style={[styles.clauseText, { color: colors.text }]}>
          <Text style={styles.boldText}>4. </Text>
          {PARAGRAPH_24.ust4}
        </Text>
        <View style={[styles.divider, { backgroundColor: tones.interwencyjny.border }]} />
        <Text style={[styles.clauseText, { color: colors.text }]}>
          <Text style={styles.boldText}>5. </Text>
          {PARAGRAPH_24.ust5}
        </Text>
      </AccordionLawCard>

      {/* § 25 — Przejmowanie kierowania taktycznego (lekkie tło zielone) */}
      <AccordionLawCard
        badge="§ 25"
        title="Przejmowanie kierowania taktycznego"
        tone={tones.taktyczny}
        expanded={Boolean(openSections.p25)}
        onToggle={() => toggleSection('p25')}
        colors={colors}
      >
        <Text style={[styles.clauseText, { color: colors.text }]}>
          <Text style={styles.boldText}>§ 25. 1. </Text>
          {PARAGRAPH_25.ust1Lead}
        </Text>
        <PointList
          points={PARAGRAPH_25.ust1Points}
          accent={tones.taktyczny.accent}
          colors={colors}
        />
        <View style={[styles.divider, { backgroundColor: tones.taktyczny.border }]} />
        <Text style={[styles.clauseText, { color: colors.text }]}>
          <Text style={styles.boldText}>2. </Text>
          {PARAGRAPH_25.ust2}
        </Text>
        <View style={[styles.divider, { backgroundColor: tones.taktyczny.border }]} />
        <Text style={[styles.clauseText, { color: colors.text }]}>
          <Text style={styles.boldText}>3. </Text>
          {PARAGRAPH_25.ust3}
        </Text>
      </AccordionLawCard>

      {/* § 26 — Przejmowanie kierowania strategicznego (lekkie tło brązowe) */}
      <AccordionLawCard
        badge="§ 26"
        title="Przejmowanie kierowania strategicznego"
        tone={tones.strategiczny}
        expanded={Boolean(openSections.p26)}
        onToggle={() => toggleSection('p26')}
        colors={colors}
      >
        <Text style={[styles.clauseText, { color: colors.text }]}>
          <Text style={styles.boldText}>§ 26. 1. </Text>
          {PARAGRAPH_26.ust1Lead}
        </Text>
        <PointList
          points={PARAGRAPH_26.ust1Points}
          accent={tones.strategiczny.accent}
          colors={colors}
        />
        <View style={[styles.divider, { backgroundColor: tones.strategiczny.border }]} />
        <Text style={[styles.clauseText, { color: colors.text }]}>
          <Text style={styles.boldText}>2. </Text>
          {PARAGRAPH_26.ust2}
        </Text>
        <View style={[styles.divider, { backgroundColor: tones.strategiczny.border }]} />
        <Text style={[styles.clauseText, { color: colors.text }]}>
          <Text style={styles.boldText}>3. </Text>
          {PARAGRAPH_26.ust3}
        </Text>
      </AccordionLawCard>

      {/* SEKCJA ROZWIJANA: NA CZYM POLEGA KIEROWANIE (§ 27) */}
      <Text style={[styles.groupHeading, { color: colors.textSecondary }]}>
        NA CZYM POLEGA KIEROWANIE — § 27 (KLIKNIJ, ABY ROZWINĄĆ)
      </Text>

      {/* § 27 ust. 1 — Kierowanie interwencyjne (lekkie tło niebieskie) */}
      <AccordionLawCard
        badge="§ 27.1"
        title="Na czym polega kierowanie interwencyjne"
        tone={tones.interwencyjny}
        expanded={Boolean(openSections.p27_1)}
        onToggle={() => toggleSection('p27_1')}
        colors={colors}
      >
        <Text style={[styles.clauseText, { color: colors.text }]}>
          <Text style={styles.boldText}>§ 27. 1. </Text>
          {PARAGRAPH_27.ust1Lead}
        </Text>
        <PointList
          points={PARAGRAPH_27.ust1Points}
          accent={tones.interwencyjny.accent}
          colors={colors}
        />
      </AccordionLawCard>

      {/* § 27 ust. 2 — Kierowanie taktyczne (lekkie tło zielone) */}
      <AccordionLawCard
        badge="§ 27.2"
        title="Na czym polega kierowanie taktyczne"
        tone={tones.taktyczny}
        expanded={Boolean(openSections.p27_2)}
        onToggle={() => toggleSection('p27_2')}
        colors={colors}
      >
        <Text style={[styles.clauseText, { color: colors.text }]}>
          <Text style={styles.boldText}>2. </Text>
          {PARAGRAPH_27.ust2Lead}
        </Text>
        <PointList
          points={PARAGRAPH_27.ust2Points}
          accent={tones.taktyczny.accent}
          colors={colors}
        />
      </AccordionLawCard>

      {/* § 27 ust. 3 — Kierowanie strategiczne (lekkie tło brązowe) */}
      <AccordionLawCard
        badge="§ 27.3"
        title="Na czym polega kierowanie strategiczne"
        tone={tones.strategiczny}
        expanded={Boolean(openSections.p27_3)}
        onToggle={() => toggleSection('p27_3')}
        colors={colors}
      >
        <Text style={[styles.clauseText, { color: colors.text }]}>
          <Text style={styles.boldText}>3. </Text>
          {PARAGRAPH_27.ust3Lead}
        </Text>
        <PointList
          points={PARAGRAPH_27.ust3Points}
          accent={tones.strategiczny.accent}
          colors={colors}
        />
      </AccordionLawCard>

      {/* § 28 — Zgłaszanie przejęcia, hierarchia, ZSR/ZSP */}
      <View
        style={[
          styles.card,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <View style={[styles.cardHeader, { borderBottomColor: colors.border }]}>
          <View style={[styles.parBadge, { backgroundColor: KDR_RED }]}>
            <Text style={styles.parBadgeText}>§ 28</Text>
          </View>
          <Text style={[styles.cardHeaderTitle, { color: colors.text }]}>
            Zgłoszenie przejęcia i zasady szczegółowe
          </Text>
        </View>
        <View style={styles.cardBody}>
          <Text style={[styles.clauseText, { color: colors.text }]}>
            <Text style={styles.boldText}>§ 28. 1. </Text>
            {PARAGRAPH_28.ust1}
          </Text>
          <View style={[styles.divider, { backgroundColor: colors.border }]} />
          <Text style={[styles.clauseText, { color: colors.text }]}>
            <Text style={styles.boldText}>2. </Text>
            {PARAGRAPH_28.ust2}
          </Text>
          <View style={[styles.divider, { backgroundColor: colors.border }]} />
          <Text style={[styles.clauseText, { color: colors.text }]}>
            <Text style={styles.boldText}>3. </Text>
            {PARAGRAPH_28.ust3}
          </Text>
          <View style={[styles.divider, { backgroundColor: colors.border }]} />
          <Text style={[styles.clauseText, { color: colors.text }]}>
            <Text style={styles.boldText}>4. </Text>
            {PARAGRAPH_28.ust4}
          </Text>
        </View>
      </View>

      {/* § 29 — Zadania sztabu (rozwijana lista) */}
      <AccordionLawCard
        badge="§ 29"
        title="Powołanie sztabu i zadania sztabu"
        tone={tones.neutral}
        expanded={Boolean(openSections.p29)}
        onToggle={() => toggleSection('p29')}
        colors={colors}
      >
        <Text style={[styles.clauseText, { color: colors.text }]}>
          <Text style={styles.boldText}>§ 29. 1. </Text>
          {PARAGRAPH_29.ust1}
        </Text>
        <View style={[styles.divider, { backgroundColor: colors.border }]} />
        <Text style={[styles.clauseText, { color: colors.text }]}>
          <Text style={styles.boldText}>2. </Text>
          {PARAGRAPH_29.ust2Lead}
        </Text>
        <PointList points={PARAGRAPH_29.ust2Points} accent={KDR_RED} colors={colors} />
      </AccordionLawCard>

      {/* § 30 — Wyłączenia */}
      <View
        style={[
          styles.card,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <View style={[styles.cardHeader, { borderBottomColor: colors.border }]}>
          <View style={[styles.parBadge, { backgroundColor: KDR_RED }]}>
            <Text style={styles.parBadgeText}>§ 30</Text>
          </View>
          <Text style={[styles.cardHeaderTitle, { color: colors.text }]}>
            Wyłączenia stosowania rozdziału
          </Text>
        </View>
        <View style={styles.cardBody}>
          <Text style={[styles.clauseText, { color: colors.text }]}>
            <Text style={styles.boldText}>§ 30. </Text>
            {PARAGRAPH_30}
          </Text>
        </View>
      </View>
    </View>
  );
}

function AccordionLawCard({
  badge,
  title,
  tone,
  expanded,
  onToggle,
  colors,
  children,
}: {
  badge: string;
  title: string;
  tone: ToneColors;
  expanded: boolean;
  onToggle: () => void;
  colors: { textSecondary: string };
  children: React.ReactNode;
}) {
  return (
    <View
      style={[
        styles.card,
        { backgroundColor: tone.bg, borderColor: tone.border },
      ]}
    >
      <TouchableOpacity
        activeOpacity={0.75}
        onPress={onToggle}
        style={styles.accordionHeader}
      >
        <View style={[styles.parBadge, { backgroundColor: tone.badgeBg }]}>
          <Text style={styles.parBadgeText}>{badge}</Text>
        </View>
        <Text style={[styles.accordionTitle, { color: tone.heading }]}>{title}</Text>
        <Ionicons
          name={expanded ? 'chevron-up' : 'chevron-down'}
          size={20}
          color={tone.heading || colors.textSecondary}
        />
      </TouchableOpacity>
      {expanded && (
        <View style={[styles.cardBody, { borderTopWidth: 1, borderTopColor: tone.border }]}>
          {children}
        </View>
      )}
    </View>
  );
}

function PointList({
  points,
  accent,
  colors,
}: {
  points: readonly LawPoint[];
  accent: string;
  colors: { text: string; textSecondary: string };
}) {
  return (
    <View style={styles.pointsList}>
      {points.map((pt) => (
        <View key={pt.num} style={styles.pointBlock}>
          <View style={styles.pointRow}>
            <Text style={[styles.pointNum, { color: accent }]}>{pt.num}</Text>
            <Text style={[styles.pointText, { color: colors.text }]}>{pt.text}</Text>
          </View>
          {pt.subPoints && pt.subPoints.length > 0 && (
            <View style={styles.subPointsList}>
              {pt.subPoints.map((sub) => (
                <View key={`${pt.num}-${sub.letter}`} style={styles.subPointRow}>
                  <Text style={[styles.subPointLetter, { color: colors.textSecondary }]}>
                    {sub.letter}
                  </Text>
                  <Text style={[styles.subPointText, { color: colors.text }]}>{sub.text}</Text>
                </View>
              ))}
            </View>
          )}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 10,
  },
  chapterHeaderCard: {
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    alignItems: 'center',
    gap: 3,
  },
  chapterTag: {
    fontSize: 12.5,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  chapterTitle: {
    fontSize: 16.5,
    fontWeight: '900',
    textAlign: 'center',
  },
  groupHeading: {
    fontSize: 11.5,
    fontWeight: '800',
    letterSpacing: 0.4,
    marginTop: 4,
    marginBottom: -2,
    paddingHorizontal: 2,
  },
  card: {
    borderRadius: 12,
    borderWidth: 1,
    overflow: 'hidden',
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  accordionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  parBadge: {
    borderRadius: 7,
    paddingHorizontal: 8,
    paddingVertical: 3,
    minWidth: 46,
    alignItems: 'center',
  },
  parBadgeText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '900',
  },
  cardHeaderTitle: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '800',
    lineHeight: 18,
  },
  accordionTitle: {
    flex: 1,
    fontSize: 14.5,
    fontWeight: '800',
    lineHeight: 19,
  },
  cardBody: {
    padding: 12,
    gap: 9,
  },
  clauseText: {
    fontSize: 13.6,
    lineHeight: 20,
  },
  boldText: {
    fontWeight: '800',
  },
  divider: {
    height: StyleSheet.hairlineWidth,
  },
  levelHighlightBox: {
    borderRadius: 10,
    borderWidth: 1,
    padding: 10,
  },
  pointsList: {
    gap: 7,
    paddingLeft: 2,
  },
  pointBlock: {
    gap: 4,
  },
  pointRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
  },
  pointNum: {
    fontSize: 13.5,
    fontWeight: '900',
    minWidth: 26,
    lineHeight: 19.5,
  },
  pointText: {
    flex: 1,
    fontSize: 13.4,
    lineHeight: 19.5,
  },
  subPointsList: {
    paddingLeft: 32,
    gap: 4,
  },
  subPointRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
  },
  subPointLetter: {
    fontSize: 13,
    fontWeight: '800',
    minWidth: 18,
    lineHeight: 19,
  },
  subPointText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 19,
  },
});
