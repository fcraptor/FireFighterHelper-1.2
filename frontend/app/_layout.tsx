import React, { useEffect, useState } from 'react';
import { Tabs, useSegments } from 'expo-router';
import { CommonActions } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { ThemeProvider, useTheme } from '../src/contexts/ThemeContext';
import { FavoritesProvider } from '../src/contexts/FavoritesContext';
import { UsageProvider } from '../src/contexts/UsageContext';
import { AirManagementProvider } from '../src/contexts/AirManagementContext';
import { CalendarPspProvider } from '../src/contexts/CalendarPspContext';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { StatusBar } from 'expo-status-bar';
import { View, StyleSheet } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppUpdateDialog } from '../src/components/AppUpdateDialog';
import { resetAllNestedStacks, resetNestedTabStack } from '../src/utils/navigationHelpers';
import {
  compareVersions,
  fetchLatestAppVersion,
  getCurrentAppVersion,
} from '../src/services/appUpdateService';

function AppUpdateGate() {
  const [showUpdateDialog, setShowUpdateDialog] = useState(false);
  const [latestVersion, setLatestVersion] = useState<string | null>(null);
  const [dialogMessage, setDialogMessage] = useState<string | undefined>();
  const [storeUrl, setStoreUrl] = useState<string | undefined>();

  useEffect(() => {
    let isMounted = true;

    const runVersionCheck = async () => {
      const latestVersionPayload = await fetchLatestAppVersion();
      if (!latestVersionPayload?.version || !isMounted) {
        return;
      }

      const currentVersion = getCurrentAppVersion();
      const targetVersion = latestVersionPayload.version;

      if (compareVersions(currentVersion, targetVersion) >= 0) {
        return;
      }

      setLatestVersion(targetVersion);
      setDialogMessage(latestVersionPayload.message);
      setStoreUrl(latestVersionPayload.storeUrl);
      setShowUpdateDialog(true);
    };

    runVersionCheck();

    return () => {
      isMounted = false;
    };
  }, []);

  const handleDismiss = () => {
    setShowUpdateDialog(false);
  };

  const handleUpdate = () => {
    setShowUpdateDialog(false);
  };

  return (
    <AppUpdateDialog
      visible={showUpdateDialog}
      latestVersion={latestVersion}
      message={dialogMessage}
      storeUrl={storeUrl}
      onClose={handleDismiss}
      onUpdate={handleUpdate}
    />
  );
}

function TabLayout() {
  const { colors, theme } = useTheme();
  const segments = useSegments() as string[];
  const insets = useSafeAreaInsets();

  const isKppFullscreenScreen =
    segments.includes('testy-kpp') &&
    (segments.includes('symulator') ||
      segments.includes('nauka-sesja') ||
      segments.includes('klucz'));

  // Reset nested stacks of Akcja & Biuro when switching to Główna / Ustawienia
  const resetStacksOnTabPress = ({ navigation }: { navigation: any }) => ({
    tabPress: () => {
      resetAllNestedStacks(navigation);
    },
  });

  // Always open the root `index` screen of Akcja or Biuro on tab press,
  // preventing React Navigation from reusing stale `route.params.screen`
  const openNestedTabRootOnPress = (tabName: 'akcja' | 'biuro') =>
    ({ navigation }: { navigation: any }) => ({
      tabPress: (e: any) => {
        e.preventDefault();
        resetAllNestedStacks(navigation);
        navigation.dispatch(
          CommonActions.navigate({
            name: tabName,
            params: { screen: 'index' },
          }),
        );
      },
      ...(tabName === 'biuro'
        ? {
            blur: () => {
              resetNestedTabStack(navigation, 'biuro');
            },
          }
        : {}),
    });

  // Calculate tab bar height with safe area
  const TAB_BAR_BASE_HEIGHT = 56;
  const tabBarHeight = TAB_BAR_BASE_HEIGHT + insets.bottom;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <StatusBar style={theme === 'dark' ? 'light' : 'dark'} />
      <Tabs
        backBehavior="history"
        screenOptions={{
          tabBarActiveTintColor: colors.primary,
          tabBarInactiveTintColor: colors.textSecondary,
          tabBarStyle: isKppFullscreenScreen
            ? { display: 'none' }
            : {
                backgroundColor: colors.card,
                borderTopColor: colors.border,
                height: tabBarHeight,
                paddingBottom: insets.bottom,
                paddingTop: 4,
              },
          tabBarLabelStyle: {
            fontSize: 11,
            fontWeight: '600',
          },
          headerStyle: {
            backgroundColor: colors.primary,
          },
          headerTintColor: '#FFFFFF',
          headerTitleStyle: {
            fontWeight: '700',
          },
          // Disable default safe area handling - we handle it manually
          tabBarHideOnKeyboard: true,
        }}
        // Override safe area insets for the tab bar
        safeAreaInsets={{ bottom: 0 }}
      >
        <Tabs.Screen
          name="index"
          options={{
            title: 'Główna',
            headerShown: false,
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="home" size={size} color={color} />
            ),
          }}
          listeners={resetStacksOnTabPress}
        />
        <Tabs.Screen
          name="akcja"
          options={{
            title: 'Akcja',
            headerShown: false,
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="flame" size={size} color={color} />
            ),
          }}
          listeners={openNestedTabRootOnPress('akcja')}
        />
        <Tabs.Screen
          name="biuro"
          options={{
            title: 'Biuro',
            headerShown: false,
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="briefcase" size={size} color={color} />
            ),
          }}
          listeners={openNestedTabRootOnPress('biuro')}
        />
        <Tabs.Screen
          name="ulubione"
          options={{
            href: null, // Ukryte z dolnej belki — ulubione są na ekranie głównym
            headerShown: false,
          }}
        />
        <Tabs.Screen
          name="ustawienia"
          options={{
            title: 'Ustawienia',
            headerShown: false,
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="settings" size={size} color={color} />
            ),
          }}
          listeners={resetStacksOnTabPress}
        />
        <Tabs.Screen
          name="strefa-zagrozenia"
          options={{
            href: null, // Hide from tab bar
            headerShown: false,
          }}
        />
        <Tabs.Screen
          name="zarzadzanie-powietrzem"
          options={{
            href: null, // Hide from tab bar
            headerShown: false,
          }}
        />
      </Tabs>
    </View>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <ThemeProvider>
          <FavoritesProvider>
            <UsageProvider>
              <AirManagementProvider>
                <CalendarPspProvider>
                  <AppUpdateGate />
                  <TabLayout />
                </CalendarPspProvider>
              </AirManagementProvider>
            </UsageProvider>
          </FavoritesProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});
