import 'text-encoding';
import React, { useEffect, useState } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { ErrorBoundary } from '../src/components/ErrorBoundary';
import { WebSocketProvider } from '../src/contexts/WebSocketContext';
import { TripProvider } from '../src/contexts/TripContext';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const prepare = async () => {
      try {
        // Any initialization can go here
      } finally {
        setReady(true);
        await SplashScreen.hideAsync();
      }
    };
    prepare();
  }, []);

  if (!ready) return null;

  return (
    <ErrorBoundary>
      <WebSocketProvider>
        <TripProvider>
          <StatusBar style="light" />
          <Stack screenOptions={{ headerShown: false }}>
            <Stack.Screen name="tabs" options={{ headerShown: false }} />
          </Stack>
        </TripProvider>
      </WebSocketProvider>
    </ErrorBoundary>
  );
}
