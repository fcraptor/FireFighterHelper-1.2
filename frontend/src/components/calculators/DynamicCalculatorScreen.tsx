// ============================================================
// DYNAMIC CALCULATOR / OFFLINE MODULE ROUTER
// Renders built-in 100% offline calculators and tactical cards
// ============================================================

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { WaterRelayCalculator } from './WaterRelayCalculator';
import { HoseTypesScreen } from '../water/HoseTypesScreen';
import { FoamAgentsScreen } from '../foam/FoamAgentsScreen';
import { FoamUsageCalculator } from '../foam/FoamUsageCalculator';
import { AdrUnSearchScreen } from './AdrUnSearchScreen';
import { AdrPlacardScreen } from '../adr/AdrPlacardScreen';
import { LprLandingGuideScreen } from '../lpr/LprLandingGuideScreen';
import { KdrRightsScreen } from '../kdr/KdrRightsScreen';
import { KdrCommandScreen } from '../kdr/KdrCommandScreen';
import { IncidentSizeScreen } from '../kdr/IncidentSizeScreen';
import { BuildingClassificationScreen } from '../kdr/BuildingClassificationScreen';
import { ExplosiveGasCalculator } from './ExplosiveGasCalculator';
import { AcetyleneGuideScreen } from '../chemistry/AcetyleneGuideScreen';
import { LpgGuideScreen } from '../chemistry/LpgGuideScreen';
import { MethaneGuideScreen } from '../chemistry/MethaneGuideScreen';
import { OdorGuideScreen } from '../chemistry/OdorGuideScreen';

interface DynamicCalculatorScreenProps {
  calculatorId: string;
  colors: {
    border: string;
    card: string;
    error: string;
    primary: string;
    surface: string;
    text: string;
    textSecondary: string;
    background?: string;
  };
}

export function DynamicCalculatorScreen({ calculatorId, colors }: DynamicCalculatorScreenProps) {
  const normalizedId = (calculatorId || '').trim().toLowerCase();
  if (normalizedId === 'water_relay' || normalizedId === 'kalkulator_przetlaczania') {
    return <WaterRelayCalculator />;
  }
  if (normalizedId === 'hose_types' || normalizedId === 'rodzaje_wezy') {
    return <HoseTypesScreen />;
  }
  if (normalizedId === 'foam_agents' || normalizedId === 'srodki_pianotworcze') {
    return <FoamAgentsScreen />;
  }
  if (normalizedId === 'foam_usage' || normalizedId === 'zuzycie_srodka_pianotworczego') {
    return <FoamUsageCalculator />;
  }
  if (normalizedId === 'adr_un_search' || normalizedId === 'szukaj_po_un') {
    return <AdrUnSearchScreen />;
  }
  if (normalizedId === 'adr_placard' || normalizedId === 'tablica_adr') {
    return <AdrPlacardScreen />;
  }
  if (normalizedId === 'lpr_landing_guide' || normalizedId === 'opis_zabezpieczenia_lpr') {
    return <LprLandingGuideScreen />;
  }
  if (normalizedId === 'kdr_rights' || normalizedId === 'uprawnienia_kdr') {
    return <KdrRightsScreen />;
  }
  if (normalizedId === 'kdr_command' || normalizedId === 'kierowanie_kdr') {
    return <KdrCommandScreen />;
  }
  if (normalizedId === 'kdr_incident_size' || normalizedId === 'wielkosc_zdarzen') {
    return <IncidentSizeScreen />;
  }
  if (normalizedId === 'kdr_building_classification' || normalizedId === 'klasyfikacja_budynkow') {
    return <BuildingClassificationScreen />;
  }
  if (
    normalizedId === 'gaz_lel_przelicznik' ||
    normalizedId === 'explosive_gas' ||
    normalizedId === 'przeliczenie_gazu_wybuchowego'
  ) {
    return <ExplosiveGasCalculator />;
  }
  if (normalizedId === 'acetylen_guide' || normalizedId === 'acetylen') {
    return <AcetyleneGuideScreen />;
  }
  if (normalizedId === 'lpg_guide' || normalizedId === 'lpg') {
    return <LpgGuideScreen />;
  }
  if (normalizedId === 'methane_guide' || normalizedId === 'metan' || normalizedId === 'lng') {
    return <MethaneGuideScreen />;
  }
  if (normalizedId === 'odor_guide' || normalizedId === 'zapach') {
    return <OdorGuideScreen />;
  }

  return (
    <View style={[styles.fallbackBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <Text style={[styles.fallbackText, { color: colors.textSecondary }]}>
        Ten moduł nie jest dostępny w tej wersji aplikacji.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  fallbackBox: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 16,
    alignItems: 'center',
  },
  fallbackText: {
    fontSize: 14,
    textAlign: 'center',
  },
});
