import type { ApiClient } from "@marketplace/api-client";
import {
  configOptions,
  type PaginationOptions,
} from "@marketplace/api-client/query";
import {
  type ConfigFeatures,
  type ConfigResponse,
  createDefaultConfig,
  getUpdateStatus,
  type UpdateStatus,
} from "@marketplace/shared/planned";
import { type QueryClient, useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { env } from "@/config/env";
import { useAppData } from "./context";

export const CONFIG_REFRESH_INTERVAL_MS = 15 * 60_000;

export const fallbackConfig: ConfigResponse = createDefaultConfig({
  turnstileSiteKey: env.turnstileSiteKey ?? null,
});

export function appConfigOptions(api: ApiClient) {
  return { ...configOptions(api), staleTime: CONFIG_REFRESH_INTERVAL_MS };
}

export function fetchConfigNow(
  queryClient: QueryClient,
  api: ApiClient,
): Promise<void> {
  return queryClient.prefetchQuery({ ...appConfigOptions(api), staleTime: 0 });
}

export function useAppConfig(): ConfigResponse {
  const { api } = useAppData();
  return useQuery(appConfigOptions(api)).data ?? fallbackConfig;
}

export function useFeatureFlags(): ConfigFeatures {
  return useAppConfig().features;
}

export function usePaginationOptions(): PaginationOptions {
  const { cursorPagination } = useFeatureFlags();
  return useMemo(() => ({ cursorPagination }), [cursorPagination]);
}

export function useUpdateStatus(): UpdateStatus {
  const config = useAppConfig();
  const { appVersion } = useAppData();
  return getUpdateStatus(appVersion, config);
}
