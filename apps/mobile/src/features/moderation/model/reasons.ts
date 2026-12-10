import {
  LISTING_REPORT_REASON_OPTIONS,
  type ReasonOption,
  USER_REPORT_REASON_OPTIONS,
} from "@marketplace/shared";
import { MESSAGE_REPORT_REASON_OPTIONS } from "@marketplace/shared/planned";
import type { ReportKind } from "./routes";

export function reasonOptionsFor(
  kind: ReportKind,
): readonly ReasonOption<string>[] {
  switch (kind) {
    case "listing":
      return LISTING_REPORT_REASON_OPTIONS;
    case "user":
      return USER_REPORT_REASON_OPTIONS;
    case "message":
      return MESSAGE_REPORT_REASON_OPTIONS;
  }
}

const allOptions: readonly ReasonOption<string>[] = [
  ...LISTING_REPORT_REASON_OPTIONS,
  ...USER_REPORT_REASON_OPTIONS,
  ...MESSAGE_REPORT_REASON_OPTIONS,
];

export function reasonLabel(kind: ReportKind, reason: string): string {
  const own = reasonOptionsFor(kind).find((option) => option.value === reason);
  if (own) return own.defaultLabel;
  const any = allOptions.find((option) => option.value === reason);
  return any?.defaultLabel ?? reason;
}

export function reasonSummary(kind: ReportKind, reasons: readonly string[]) {
  return [...new Set(reasons)]
    .map((reason) => reasonLabel(kind, reason))
    .join(", ");
}
