import { z } from "zod";
import type { ReasonOption } from "../constants/reasons.ts";

export const MESSAGE_REPORT_REASONS = [
  "harassment",
  "scam",
  "inappropriate",
  "other",
] as const;
export type MessageReportReason = (typeof MESSAGE_REPORT_REASONS)[number];

export const MESSAGE_REPORT_REASON_OPTIONS: readonly ReasonOption<MessageReportReason>[] =
  [
    {
      value: "harassment",
      labelKey: "report.message.harassment",
      defaultLabel: "Harassment or abusive behavior",
    },
    {
      value: "scam",
      labelKey: "report.message.scam",
      defaultLabel: "Scam or fraud",
    },
    {
      value: "inappropriate",
      labelKey: "report.message.inappropriate",
      defaultLabel: "Inappropriate or offensive",
    },
    {
      value: "other",
      labelKey: "report.message.other",
      defaultLabel: "Other",
    },
  ];

export const reportMessageBodySchema = z.object({
  reason: z.enum(MESSAGE_REPORT_REASONS),
});
export type ReportMessageBody = z.infer<typeof reportMessageBodySchema>;
