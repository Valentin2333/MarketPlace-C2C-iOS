import {
  adminMessageReportOptions,
  queryKeys,
  useAdminMessageReports as useAdminMessageReportsQuery,
  useApiClient,
} from "@marketplace/api-client/query";
import type { MessageReportGroup } from "@marketplace/shared/planned";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useFeatureFlags } from "@/data";
import { useSession } from "@/features/session";

export function useMessageReportsEnabled(): boolean {
  return useFeatureFlags().messageReports;
}

export function useAdminMessageReports() {
  const { isAdmin } = useSession();
  const enabled = useMessageReportsEnabled();
  return useAdminMessageReportsQuery({ enabled: enabled && isAdmin });
}

export function useAdminMessageReport(reportId: string) {
  const options = adminMessageReportOptions(useApiClient(), reportId);
  const { isAdmin } = useSession();
  const enabled = useMessageReportsEnabled();
  return useQuery({
    ...options,
    enabled: enabled && isAdmin && options.enabled,
  });
}

export function useMarkMessageReportSeen() {
  const api = useApiClient();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (reportId: string) =>
      api.admin.markMessageReportsSeen(reportId),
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
  const api = useApiClient();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (reportId: string) => api.admin.dismissMessageReports(reportId),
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
