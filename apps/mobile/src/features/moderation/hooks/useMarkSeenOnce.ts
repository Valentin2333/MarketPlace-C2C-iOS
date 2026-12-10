import { useMarkReportsSeen } from "@marketplace/api-client/query";
import { useEffect, useRef } from "react";
import type { ReportKind } from "../model/routes";
import { useMarkMessageReportSeen } from "./useMessageReports";

export function useMarkSeenOnce(
  kind: ReportKind,
  id: string,
  ready: boolean,
): void {
  const reports = useMarkReportsSeen();
  const messages = useMarkMessageReportSeen();
  const done = useRef<string | null>(null);
  const markReports = reports.mutate;
  const markMessage = messages.mutate;

  useEffect(() => {
    if (!ready || done.current === id) return;
    done.current = id;
    if (kind === "message") markMessage(id);
    else markReports({ kind, id });
  }, [ready, kind, id, markReports, markMessage]);
}
