import { useApiClient } from "@marketplace/api-client/query";
import { useMemo } from "react";
import { env } from "@/config/env";
import { useAppData } from "@/data";
import { createPlannedApi, type PlannedApi } from "../model/plannedApi";

export function usePlannedApi(): PlannedApi {
  const api = useApiClient();
  const { appVersion } = useAppData();
  return useMemo(
    () =>
      createPlannedApi({
        baseUrl: env.apiUrl,
        fetch: (input, init) => globalThis.fetch(input, init),
        getToken: () => api.getFreshAccessToken(),
        refreshToken: () => api.refreshAccessToken(),
        appVersion,
      }),
    [api, appVersion],
  );
}
