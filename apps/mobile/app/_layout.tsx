import "@/global.css";
import {
  DarkTheme,
  DefaultTheme,
  SplashScreen,
  Stack,
  type Theme,
  ThemeProvider,
} from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { AppProviders, describeApiError } from "@/data/providers";
import { AppearanceSync } from "@/features/profile";
import { SessionGate, SessionProvider } from "@/features/session";
import { initMonitoring, withMonitoring } from "@/platform/monitoring";
import {
  type ColorScheme,
  navigationColors,
  useColorSchemeName,
} from "@/theme";
import { UIProvider, useAppFonts } from "@/ui";

initMonitoring();
SplashScreen.preventAutoHideAsync();

export const unstable_settings = {
  initialRouteName: "(tabs)",
};

function navigationTheme(scheme: ColorScheme): Theme {
  const base = scheme === "dark" ? DarkTheme : DefaultTheme;
  return {
    ...base,
    colors: { ...base.colors, ...navigationColors(scheme) },
  };
}

function RootLayout() {
  const scheme = useColorSchemeName();
  const fontsReady = useAppFonts();
  const [sessionReady, setSessionReady] = useState(false);
  const onSessionReady = useCallback(() => setSessionReady(true), []);

  useEffect(() => {
    if (fontsReady && sessionReady) SplashScreen.hideAsync();
  }, [fontsReady, sessionReady]);

  if (!fontsReady) return null;

  return (
    <AppProviders>
      <ThemeProvider value={navigationTheme(scheme)}>
        <UIProvider describeError={describeApiError}>
          <SessionProvider onReady={onSessionReady}>
            <AppearanceSync />
            <SessionGate>
              <Stack screenOptions={{ headerShown: false }}>
                <Stack.Screen name="(tabs)" />
                <Stack.Screen
                  name="(auth)"
                  options={{ presentation: "modal" }}
                />
                <Stack.Screen
                  name="(info)"
                  options={{ presentation: "modal" }}
                />
                <Stack.Screen
                  name="+not-found"
                  options={{ headerShown: true, title: "Not found" }}
                />
              </Stack>
            </SessionGate>
          </SessionProvider>
        </UIProvider>
      </ThemeProvider>
    </AppProviders>
  );
}

export default withMonitoring(RootLayout);
