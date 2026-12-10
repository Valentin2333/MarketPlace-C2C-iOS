import { ApiClientProvider } from "@marketplace/api-client/query";
import { QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import type { AppData } from "@/data/appData";
import { AppDataContext } from "@/data/context";

const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

export type TestProvidersProps = {
  data: AppData;
  children: ReactNode;
};

export function TestProviders({ data, children }: TestProvidersProps) {
  return (
    <SafeAreaProvider initialMetrics={metrics}>
      <AppDataContext value={data}>
        <QueryClientProvider client={data.queryClient}>
          <ApiClientProvider client={data.api}>{children}</ApiClientProvider>
        </QueryClientProvider>
      </AppDataContext>
    </SafeAreaProvider>
  );
}
