import React from 'react';
import { Stack } from 'expo-router';

export const unstable_settings = {
  initialRouteName: 'index',
};

export default function TestyPspLayout() {
  return (
    <Stack
      initialRouteName="index"
      screenOptions={{
        headerShown: false,
      }}
    >
      <Stack.Screen name="index" />
      <Stack.Screen name="nauka" />
      <Stack.Screen name="dzialy" />
      <Stack.Screen
        name="nauka-sesja"
        options={{
          gestureEnabled: false,
        }}
      />
      <Stack.Screen name="klucz" />
    </Stack>
  );
}
