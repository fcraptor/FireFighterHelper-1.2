import React from 'react';
import { Stack } from 'expo-router';

export default function BiuroLayout() {
  return (
    <Stack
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
        name="testy-kpp"
        options={{
          headerShown: false,
        }}
      />
    </Stack>
  );
}
