import { z } from "zod";
import type { ReasonOption } from "../constants/reasons.ts";
import {
  extensibleEnum,
  idSchema,
  isoDateTimeSchema,
  nullableStringSchema,
} from "../schemas/common.ts";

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

export const messageReportReasonValueSchema = extensibleEnum(
  MESSAGE_REPORT_REASONS,
  "other",
);

export const messageReportGroupSchema = z.object({
  reportId: idSchema,
  messageId: idSchema.nullable(),
  listingId: idSchema.nullable(),
  listingTitle: nullableStringSchema,
  senderId: idSchema.nullable(),
  senderName: nullableStringSchema,
  bodySnapshot: z.string(),
  count: z.number().int(),
  unseenCount: z.number().int(),
  reasons: z.array(messageReportReasonValueSchema),
  lastReportedAt: isoDateTimeSchema,
});
export type MessageReportGroup = z.infer<typeof messageReportGroupSchema>;

export const messageReportGroupsResponseSchema = z.object({
  reports: z.array(messageReportGroupSchema),
});
export type MessageReportGroupsResponse = z.infer<
  typeof messageReportGroupsResponseSchema
>;

export const messageReportRowSchema = z.object({
  id: idSchema,
  reason: messageReportReasonValueSchema,
  created_at: isoDateTimeSchema,
  reporter_id: idSchema,
  reporter_email: z.string(),
  reporter_name: nullableStringSchema,
});
export type MessageReportRow = z.infer<typeof messageReportRowSchema>;

export const messageReportDetailSchema = z.object({
  message: z.object({
    id: idSchema.nullable(),
    body: z.string(),
    sentAt: isoDateTimeSchema.nullable(),
  }),
  sender: z
    .object({ id: idSchema, name: nullableStringSchema, email: z.string() })
    .nullable(),
  listing: z.object({ id: idSchema, title: z.string() }).nullable(),
  reports: z.array(messageReportRowSchema),
});
export type MessageReportDetail = z.infer<typeof messageReportDetailSchema>;

export const reportMessageBodySchema = z.object({
  reason: z.enum(MESSAGE_REPORT_REASONS),
});
export type ReportMessageBody = z.infer<typeof reportMessageBodySchema>;
