import { describe, expect, it } from "vitest";
import { parseWsMessage, toStrictSchema, wsEventSchema } from "../src/index.ts";
import { ids, message } from "./fixtures.ts";

function frame(event: string, payload: unknown): string {
  return JSON.stringify({ event, payload });
}

describe("parseWsMessage", () => {
  it.each([
    ["listing:new", { listingId: ids.listing }],
    ["message:new", { listingId: ids.listing, message }],
    ["message:read", { listingId: ids.listing, readerId: ids.other }],
    ["report:new", { kind: "listing", listingId: ids.listing }],
    ["report:new", { kind: "user", reportedId: ids.other }],
    ["report:new", { kind: "message", reportId: ids.report }],
  ])("parses %s", (event, payload) => {
    const result = parseWsMessage(frame(event, payload));
    expect(result).toEqual({ ok: true, event: { event, payload } });
    expect(toStrictSchema(wsEventSchema).parse({ event, payload })).toEqual({
      event,
      payload,
    });
  });

  it("accepts an already parsed frame", () => {
    const result = parseWsMessage({
      event: "listing:new",
      payload: { listingId: ids.listing },
    });
    expect(result.ok).toBe(true);
  });

  it("drops non-JSON frames", () => {
    expect(parseWsMessage("not json")).toEqual({
      ok: false,
      reason: "invalid_json",
    });
  });

  it("drops frames without an event name", () => {
    expect(parseWsMessage(JSON.stringify({ payload: {} }))).toEqual({
      ok: false,
      reason: "invalid_frame",
    });
  });

  it("ignores unknown events so newer servers can add them", () => {
    expect(parseWsMessage(frame("listing:sold", {}))).toEqual({
      ok: false,
      reason: "unknown_event",
      eventName: "listing:sold",
    });
  });

  it("reports issue paths, not values, for bad payloads", () => {
    const result = parseWsMessage(
      frame("message:new", {
        listingId: ids.listing,
        message: { ...message, body: 5 },
      }),
    );
    expect(result).toEqual({
      ok: false,
      reason: "invalid_payload",
      eventName: "message:new",
      issuePaths: ["payload.message.body"],
    });
  });

  it("drops report events of an unknown kind", () => {
    const result = parseWsMessage(frame("report:new", { kind: "review" }));
    expect(result.ok).toBe(false);
  });
});
