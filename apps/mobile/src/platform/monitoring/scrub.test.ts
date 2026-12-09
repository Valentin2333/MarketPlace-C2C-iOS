import { scrub, scrubText } from "./scrub";

describe("scrubText", () => {
  it("filters email addresses and token query parameters", () => {
    expect(
      scrubText(
        "GET /auth/verify-email?token=abc123&next=/profile for ana@example.com",
      ),
    ).toBe(
      "GET /auth/verify-email?token=[Filtered]&next=/profile for [Filtered]",
    );
  });
});

describe("scrub", () => {
  it("filters sensitive keys at any depth", () => {
    expect(
      scrub({
        request: {
          headers: {
            Authorization: "Bearer x",
            Cookie: "sid=1",
            Accept: "*/*",
          },
          body: '{"password":"secret"}',
        },
        extra: { refreshToken: "r", accessToken: "a", password: "p", page: 2 },
      }),
    ).toEqual({
      request: {
        headers: {
          Authorization: "[Filtered]",
          Cookie: "[Filtered]",
          Accept: "*/*",
        },
        body: "[Filtered]",
      },
      extra: {
        refreshToken: "[Filtered]",
        accessToken: "[Filtered]",
        password: "[Filtered]",
        page: 2,
      },
    });
  });

  it("scrubs strings inside arrays and keeps other values", () => {
    expect(scrub(["mail ana@example.com", 3, null, true])).toEqual([
      "mail [Filtered]",
      3,
      null,
      true,
    ]);
  });
});
