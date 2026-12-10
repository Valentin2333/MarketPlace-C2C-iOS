import { formatAbsoluteDateTime } from "@marketplace/shared";
import { useRouter } from "expo-router";
import { deviceLocale, EmptyState, ListRow, ListSection } from "@/ui";
import { moderationCopy } from "../model/copy";
import { reasonLabel } from "../model/reasons";
import { profileHref, type ReportKind } from "../model/routes";

export type ReportEntry = {
  id: string;
  reason: string;
  created_at: string;
  reporter_id: string;
  reporter_email: string;
  reporter_name: string | null;
};

export type ReportEntriesProps = {
  kind: ReportKind;
  reports: readonly ReportEntry[];
  emptyTitle: string;
};

export function ReportEntries({
  kind,
  reports,
  emptyTitle,
}: ReportEntriesProps) {
  const router = useRouter();
  if (reports.length === 0) {
    return <EmptyState icon="flag" title={emptyTitle} className="py-8" />;
  }
  const locale = deviceLocale();
  return (
    <ListSection header={moderationCopy.admin.reportsHeader(reports.length)}>
      {reports.map((report) => (
        <ListRow
          key={report.id}
          testID="report-entry"
          title={reasonLabel(kind, report.reason)}
          subtitle={[
            formatAbsoluteDateTime(report.created_at, locale),
            moderationCopy.admin.reporter(
              report.reporter_name,
              report.reporter_email,
            ),
          ]
            .filter(Boolean)
            .join("\n")}
          accessibilityHint="Opens the reporter's profile"
          onPress={() => router.push(profileHref(report.reporter_id))}
        />
      ))}
    </ListSection>
  );
}
