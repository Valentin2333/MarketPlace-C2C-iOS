import { STALE_TIMES } from "@marketplace/api-client/query";
import { appConfigOptions, CONFIG_REFRESH_INTERVAL_MS } from "./config";
import { createTestAppData } from "./testing";

describe("app config options", () => {
  it("use the 5 min config staleTime from data-flow §4", () => {
    const { data } = createTestAppData();

    expect(appConfigOptions(data.api).staleTime).toBe(STALE_TIMES.config);
    expect(CONFIG_REFRESH_INTERVAL_MS).toBe(5 * 60_000);
  });
});
