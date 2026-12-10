import { z } from "zod";
import { idSchema } from "./common.ts";
import { messageSchema } from "./messages.ts";

export const WS_EVENT_NAMES = [
  "listing:new",
  "message:new",
  "message:read",
  "report:new",
] as const;
export type WsEventName = (typeof WS_EVENT_NAMES)[number];

export const wsFrameSchema = z.object({
  event: z.string(),
  payload: z.unknown(),
});
export type WsFrame = z.infer<typeof wsFrameSchema>;

export const listingNewEventSchema = z.object({ listingId: idSchema });
export type ListingNewEvent = z.infer<typeof listingNewEventSchema>;

export const messageNewEventSchema = z.object({
  listingId: idSchema,
  message: messageSchema,
});
export type MessageNewEvent = z.infer<typeof messageNewEventSchema>;

export const messageReadEventSchema = z.object({
  listingId: idSchema,
  readerId: idSchema,
});
export type MessageReadEvent = z.infer<typeof messageReadEventSchema>;

export const reportNewEventSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("listing"), listingId: idSchema }),
  z.object({ kind: z.literal("user"), reportedId: idSchema }),
  z.object({ kind: z.literal("message"), reportId: idSchema }),
]);
export type ReportNewEvent = z.infer<typeof reportNewEventSchema>;

export const wsEventPayloadSchemas = {
  "listing:new": listingNewEventSchema,
  "message:new": messageNewEventSchema,
  "message:read": messageReadEventSchema,
  "report:new": reportNewEventSchema,
} as const;

export const wsEventSchema = z.discriminatedUnion("event", [
  z.object({ event: z.literal("listing:new"), payload: listingNewEventSchema }),
  z.object({ event: z.literal("message:new"), payload: messageNewEventSchema }),
  z.object({
    event: z.literal("message:read"),
    payload: messageReadEventSchema,
  }),
  z.object({ event: z.literal("report:new"), payload: reportNewEventSchema }),
]);
export type WsEvent = z.infer<typeof wsEventSchema>;

export type WsParseResult =
  | { ok: true; event: WsEvent }
  | {
      ok: false;
      reason: "invalid_json" | "invalid_frame" | "unknown_event";
      eventName?: string;
    }
  | {
      ok: false;
      reason: "invalid_payload";
      eventName: WsEventName;
      issuePaths: string[];
    };

function isWsEventName(value: string): value is WsEventName {
  return (WS_EVENT_NAMES as readonly string[]).includes(value);
}

export function parseWsMessage(data: unknown): WsParseResult {
  let raw: unknown = data;
  if (typeof data === "string") {
    try {
      raw = JSON.parse(data);
    } catch {
      return { ok: false, reason: "invalid_json" };
    }
  }
  const frame = wsFrameSchema.safeParse(raw);
  if (!frame.success) return { ok: false, reason: "invalid_frame" };
  const { event, payload } = frame.data;
  if (!isWsEventName(event)) {
    return { ok: false, reason: "unknown_event", eventName: event };
  }
  const parsed = wsEventSchema.safeParse({ event, payload });
  if (!parsed.success) {
    return {
      ok: false,
      reason: "invalid_payload",
      eventName: event,
      issuePaths: parsed.error.issues.map((issue) =>
        issue.path.map(String).join("."),
      ),
    };
  }
  return { ok: true, event: parsed.data };
}
