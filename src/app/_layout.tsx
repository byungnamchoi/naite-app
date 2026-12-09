import '@/global.css';

import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';

import { LockGate } from '@/features/security/lock-gate';
import { useLedger } from '@/store/ledger';
import { useGuide } from '@/store/onboarding';
import { startFocusMemory } from '@/ui/focus-memory';
import { useReduceMotion } from '@/ui/use-reduce-motion';
import { useTheme } from '@/ui/use-theme';
import { useWebCssVariables } from '@/ui/use-web-css-variables';

SplashScreen.preventAutoHideAsync();
startFocusMemory();

export default function RootLayout() {
  // The ledger (with the lock setting) and the first-run guide's step: both decide the first frame.
  const ledgerLoaded = useLedger((s) => s.hydrated);
  const guideLoaded = useGuide((s) => s.hydrated);
  const hydrated = ledgerLoaded && guideLoaded;
  const { colors, scheme } = useTheme();
  const reduceMotion = useReduceMotion();
  useWebCssVariables(colors, scheme);

  useEffect(() => {
    if (hydrated) SplashScreen.hideAsync();
  }, [hydrated]);

  // The splash stays up until both have loaded, so an existing user never sees the guide flash.
  if (!hydrated) return null;

  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  const navTheme = {
    ...base,
    colors: {
      ...base.colors,
      background: colors.background,
      card: colors.card,
      text: colors.foreground,
      border: colors.border,
      primary: colors.primary,
    },
  };
  const modal = { presentation: 'modal' as const };

  return (
    <ThemeProvider value={navTheme}>
      <LockGate>
        <Stack
          screenOptions={{
            headerShown: false,
            animation: reduceMotion ? 'none' : 'default',
            contentStyle: { backgroundColor: colors.background },
          }}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="entry" options={modal} />
          <Stack.Screen name="plan" options={modal} />
          <Stack.Screen name="instrument" options={modal} />
          <Stack.Screen name="quote" options={modal} />
          <Stack.Screen name="holding" options={modal} />
          <Stack.Screen name="settings" options={modal} />
          <Stack.Screen name="manage" options={modal} />
          <Stack.Screen name="about" options={modal} />
          <Stack.Screen name="contact" options={modal} />
          <Stack.Screen name="legal/[doc]" options={modal} />
          <Stack.Screen name="licenses" options={modal} />
        </Stack>
      </LockGate>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
    </ThemeProvider>
  );
}
