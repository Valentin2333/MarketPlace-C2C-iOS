import { ApiError } from "@marketplace/api-client";
import { describeApiError } from "./errors";

const httpError = (status: number, message = "") =>
  new ApiError({ kind: "http", route: "/listings", status, message });

describe("describeApiError", () => {
  it("maps HTTP statuses to error kinds", () => {
    expect(describeApiError(httpError(404))).toEqual({ kind: "not_found" });
    expect(describeApiError(httpError(503))).toEqual({ kind: "server" });
    expect(describeApiError(new Error("boom"))).toEqual({ kind: "unknown" });
  });

  it("keeps displayable server messages for user-fixable kinds", () => {
    expect(describeApiError(httpError(400, "Title is too long."))).toEqual({
      kind: "validation",
      serverMessage: "Title is too long.",
    });
    expect(describeApiError(httpError(500, "Title is too long."))).toEqual({
      kind: "server",
    });
    expect(describeApiError(httpError(409, "<html>"))).toEqual({
      kind: "conflict",
    });
  });
});
