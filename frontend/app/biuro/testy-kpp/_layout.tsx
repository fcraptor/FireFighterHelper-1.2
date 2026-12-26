import React from 'react';
import { Stack } from 'expo-router';

export default function TestyKppLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
      }}
    >
      <Stack.Screen name="index" />
      <Stack.Screen name="testy" />
      <Stack.Screen name="nauka" />
      <Stack.Screen
        name="nauka-sesja"
        options={{
          gestureEnabled: false,
        }}
      />
      <Stack.Screen name="klucz" />
      <Stack.Screen
        name="symulator"
        options={{
          gestureEnabled: false,
        }}
      />
    </Stack>
  );
}
