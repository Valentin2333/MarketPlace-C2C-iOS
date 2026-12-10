import { isHttpStatus } from "@marketplace/api-client";
import { useReportListing, useReportUser } from "@marketplace/api-client/query";
import type { ListingReportReason } from "@marketplace/shared";
import type { MessageReportReason } from "@marketplace/shared/planned";
import { useMutation } from "@tanstack/react-query";
import { useCallback } from "react";
import type { ReportKind } from "../model/routes";
import { usePlannedApi } from "./usePlannedApi";

export type ReportOutcome = "sent" | "already" | "unavailable";

export function useSubmitReport(kind: ReportKind, targetId: string) {
  const listing = useReportListing();
  const user = useReportUser();
  const planned = usePlannedApi();
  const message = useMutation({
    mutationFn: (reason: MessageReportReason) =>
      planned.messageReports.report(targetId, reason),
  });

  const submit = useCallback(
    async (reason: string): Promise<ReportOutcome> => {
      try {
        if (kind === "listing") {
          await listing.mutateAsync({
            listingId: targetId,
            reason: reason as ListingReportReason,
          });
        } else if (kind === "user") {
          await user.mutateAsync({ userId: targetId, reason });
        } else {
          await message.mutateAsync(reason as MessageReportReason);
        }
        return "sent";
      } catch (error) {
        if (isHttpStatus(error, 409)) return "already";
        if (kind === "message" && isHttpStatus(error, 404)) {
          return "unavailable";
        }
        throw error;
      }
    },
    [kind, targetId, listing, user, message],
  );

  const pending =
    kind === "listing"
      ? listing.isPending
      : kind === "user"
        ? user.isPending
        : message.isPending;

  return { submit, pending };
}
