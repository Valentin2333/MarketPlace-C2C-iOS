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

export { RootErrorBoundary as ErrorBoundary } from "@/features/session";

import { GestureRoot } from "@/platform/gestures";
import { initMonitoring, withMonitoring } from "@/platform/monitoring";
import {
  type ColorScheme,
  navigationColors,
  useColorSchemeName,
} from "@/theme";
import { sheetOptions, UIProvider, useAppFonts } from "@/ui";

initMonitoring();
SplashScreen.preventAutoHideAsync();

const SPLASH_MAX_MS = 6_000;

function hideSplash() {
  void SplashScreen.hideAsync().catch(() => undefined);
}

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
  const [appearanceReady, setAppearanceReady] = useState(false);
  const onAppearanceReady = useCallback(() => setAppearanceReady(true), []);

  useEffect(() => {
    if (fontsReady && sessionReady && appearanceReady) hideSplash();
  }, [fontsReady, sessionReady, appearanceReady]);

  useEffect(() => {
    const timer = setTimeout(hideSplash, SPLASH_MAX_MS);
    return () => clearTimeout(timer);
  }, []);

  if (!fontsReady) return null;

  return (
    <GestureRoot>
      <AppProviders>
        <ThemeProvider value={navigationTheme(scheme)}>
          <UIProvider describeError={describeApiError}>
            <SessionProvider onReady={onSessionReady}>
              <AppearanceSync onReady={onAppearanceReady} />
              <SessionGate>
                <Stack screenOptions={{ headerShown: false }}>
                  <Stack.Screen name="(tabs)" />
                  <Stack.Screen
                    name="(auth)"
                    options={{ presentation: "modal" }}
                  />
                  <Stack.Screen
                    name="(modals)/sell/new"
                    options={{ presentation: "modal", headerShown: true }}
                  />
                  <Stack.Screen
                    name="(modals)/listings/[id]/edit"
                    options={{
                      presentation: "modal",
                      headerShown: true,
                      title: "",
                    }}
                  />
                  <Stack.Screen
                    name="(modals)/listings/[id]/photos"
                    options={{
                      presentation: "fullScreenModal",
                      animation: "fade",
                      headerShown: false,
                      contentStyle: { backgroundColor: "#000" },
                    }}
                  />
                  <Stack.Screen
                    name="(modals)/report/listing/[id]"
                    options={sheetOptions({ detents: [0.6, 1] })}
                  />
                  <Stack.Screen
                    name="(modals)/report/user/[id]"
                    options={sheetOptions({ detents: [0.6, 1] })}
                  />
                  <Stack.Screen
                    name="(modals)/report/message/[id]"
                    options={sheetOptions({ detents: [0.6, 1] })}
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
    </GestureRoot>
  );
}

export default withMonitoring(RootLayout);
