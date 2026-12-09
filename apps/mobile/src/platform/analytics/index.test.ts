import {
  createAnalytics,
  createConsoleAnalytics,
  noopAnalytics,
} from "./index";

describe("analytics", () => {
  it("is a no-op by default", () => {
    const log = jest.spyOn(console, "log").mockImplementation(() => undefined);

    const analytics = createAnalytics("none");
    analytics.track("listing_viewed", { listing_category: "books" });
    analytics.screen("BRW-01");

    expect(analytics).toBe(noopAnalytics);
    expect(log).not.toHaveBeenCalled();
    log.mockRestore();
  });

  it("logs events through the console adapter", () => {
    const log = jest.fn();
    const analytics = createConsoleAnalytics(log);

    analytics.track("listing_viewed", { listing_category: "books" });
    analytics.screen("BRW-01");
    analytics.reset();

    expect(log).toHaveBeenNthCalledWith(
      1,
      "[analytics] track",
      "listing_viewed",
      {
        listing_category: "books",
      },
    );
    expect(log).toHaveBeenNthCalledWith(2, "[analytics] screen", "BRW-01", {});
    expect(log).toHaveBeenNthCalledWith(3, "[analytics] reset");
  });

  it("selects the console adapter when configured", () => {
    expect(createAnalytics("console")).not.toBe(noopAnalytics);
  });
});
