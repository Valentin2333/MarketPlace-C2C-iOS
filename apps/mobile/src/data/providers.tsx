import { ApiClientProvider } from "@marketplace/api-client/query";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import {
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import { appVersion, runtimeVersion } from "@/platform/app-info";
import { type AppData, createAppData } from "./appData";
import { fetchConfigNow } from "./config";
import { AppDataContext } from "./context";
import { bindQueryManagers } from "./managers";
import { createPersistOptions } from "./persistence";

export { describeApiError } from "./errors";

export type AppProvidersProps = {
  children: ReactNode;
  data?: AppData;
};

export function AppProviders({ children, data }: AppProvidersProps) {
  const [appData] = useState(
    () => data ?? createAppData({ appVersion, runtimeVersion }),
  );
  const persistOptions = useMemo(
    () =>
      createPersistOptions(
        appData.persister,
        appData.appVersion,
        appData.runtimeVersion,
      ),
    [appData],
  );

  useEffect(() => bindQueryManagers(), []);

  const onRestored = useCallback(async () => {
    await Promise.all([
      appData.queryClient.resumePausedMutations(),
      fetchConfigNow(appData.queryClient, appData.api),
    ]);
  }, [appData]);

  return (
    <AppDataContext value={appData}>
      <PersistQueryClientProvider
        client={appData.queryClient}
        persistOptions={persistOptions}
        onSuccess={onRestored}
      >
        <ApiClientProvider client={appData.api}>{children}</ApiClientProvider>
      </PersistQueryClientProvider>
    </AppDataContext>
  );
}
