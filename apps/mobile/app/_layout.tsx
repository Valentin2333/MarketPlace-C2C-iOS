import "@/global.css";
import {
  DarkTheme,
  DefaultTheme,
  SplashScreen,
  Stack,
  type Theme,
  ThemeProvider,
} from "expo-router";
import { useEffect } from "react";
import { AppProviders, describeApiError } from "@/data/providers";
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

  useEffect(() => {
    if (fontsReady) SplashScreen.hideAsync();
  }, [fontsReady]);

  if (!fontsReady) return null;

  return (
    <AppProviders>
      <ThemeProvider value={navigationTheme(scheme)}>
        <UIProvider describeError={describeApiError}>
          <Stack screenOptions={{ headerShown: false }}>
            <Stack.Screen name="(tabs)" />
            <Stack.Screen
              name="+not-found"
              options={{ headerShown: true, title: "Not found" }}
            />
          </Stack>
        </UIProvider>
      </ThemeProvider>
    </AppProviders>
  );
}

export default withMonitoring(RootLayout);
