import {
  useAdminMessageReport as useAdminMessageReportQuery,
  useAdminMessageReports as useAdminMessageReportsQuery,
} from "@marketplace/api-client/query";
import { useFeatureFlags } from "@/data";
import { useSession } from "@/features/session";

export {
  useDismissMessageReport,
  useMarkMessageReportSeen,
} from "@marketplace/api-client/query";

export function useMessageReportsEnabled(): boolean {
  return useFeatureFlags().messageReports;
}

export function useAdminMessageReports() {
  const { isAdmin } = useSession();
  const enabled = useMessageReportsEnabled();
  return useAdminMessageReportsQuery({ enabled: enabled && isAdmin });
}

export function useAdminMessageReport(reportId: string) {
  const { isAdmin } = useSession();
  const enabled = useMessageReportsEnabled();
  return useAdminMessageReportQuery(reportId, { enabled: enabled && isAdmin });
}
