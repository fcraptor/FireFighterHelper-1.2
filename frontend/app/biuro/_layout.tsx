import React from 'react';
import { Stack } from 'expo-router';

export const unstable_settings = {
  initialRouteName: 'index',
};

export default function BiuroLayout() {
  return (
    <Stack
      initialRouteName="index"
      screenOptions={{
        headerStyle: {
          backgroundColor: '#1565C0',
        },
        headerTintColor: '#FFFFFF',
        headerTitleStyle: {
          fontWeight: '700',
        },
      }}
    >
      <Stack.Screen
        name="index"
        options={{
          headerShown: false,
        }}
      />
      <Stack.Screen
        name="pdf-viewer"
        options={{
          title: 'Dokument',
        }}
      />
      <Stack.Screen
        name="kalendarz-psp"
        options={{
          headerShown: false,
        }}
      />
      <Stack.Screen
        name="kalendarz-psp-ustawienia"
        options={{
          headerShown: false,
        }}
      />
      <Stack.Screen
        name="baza-wiedzy"
        options={{
          title: 'Baza wiedzy KG',
        }}
      />
      <Stack.Screen
        name="moje-materialy"
        options={{
          title: 'Moje materiały',
        }}
      />
      <Stack.Screen
        name="test-sprawnosci"
        options={{
          title: 'Test sprawności fizycznej',
        }}
      />
      <Stack.Screen
        name="dokumenty"
        options={{
          title: 'Dokumenty dla strażaków',
        }}
      />
      <Stack.Screen
        name="testy-kpp"
        options={{
          headerShown: false,
        }}
      />
      <Stack.Screen
        name="testy-psp"
        options={{
          headerShown: false,
        }}
      />
    </Stack>
  );
}
