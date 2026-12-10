import {
  GC_TIMES,
  queryKeys,
  STALE_TIMES,
} from "@marketplace/api-client/query";
import { isUuid } from "@marketplace/shared";
import type { MessageReportGroup } from "@marketplace/shared/planned";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useFeatureFlags } from "@/data";
import { useSession } from "@/features/session";
import { usePlannedApi } from "./usePlannedApi";

export function useMessageReportsEnabled(): boolean {
  return useFeatureFlags().messageReports;
}

export function useAdminMessageReports() {
  const api = usePlannedApi();
  const { isAdmin } = useSession();
  const enabled = useMessageReportsEnabled();
  return useQuery({
    queryKey: queryKeys.admin.messageReports(),
    queryFn: ({ signal }) => api.messageReports.list(signal),
    staleTime: STALE_TIMES.admin,
    gcTime: GC_TIMES.admin,
    enabled: enabled && isAdmin,
  });
}

export function useAdminMessageReport(reportId: string) {
  const api = usePlannedApi();
  const { isAdmin } = useSession();
  const enabled = useMessageReportsEnabled();
  return useQuery({
    queryKey: queryKeys.admin.messageReport(reportId),
    queryFn: ({ signal }) => api.messageReports.detail(reportId, signal),
    staleTime: STALE_TIMES.admin,
    gcTime: GC_TIMES.admin,
    enabled: enabled && isAdmin && isUuid(reportId),
  });
}

export function useMarkMessageReportSeen() {
  const api = usePlannedApi();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (reportId: string) => api.messageReports.markSeen(reportId),
    onMutate: (reportId) => {
      client.setQueryData<MessageReportGroup[]>(
        queryKeys.admin.messageReports(),
        (rows) =>
          rows?.map((row) =>
            row.reportId === reportId ? { ...row, unseenCount: 0 } : row,
          ),
      );
    },
    onSettled: () =>
      client.invalidateQueries({ queryKey: queryKeys.admin.messageReports() }),
  });
}

export function useDismissMessageReport() {
  const api = usePlannedApi();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (reportId: string) => api.messageReports.dismiss(reportId),
    onSuccess: (_data, reportId) => {
      client.setQueryData<MessageReportGroup[]>(
        queryKeys.admin.messageReports(),
        (rows) => rows?.filter((row) => row.reportId !== reportId),
      );
      client.removeQueries({
        queryKey: queryKeys.admin.messageReport(reportId),
      });
      return client.invalidateQueries({
        queryKey: queryKeys.admin.messageReports(),
      });
    },
  });
}
