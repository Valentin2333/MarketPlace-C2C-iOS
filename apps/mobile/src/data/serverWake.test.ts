import { DEFAULT_TIMEOUT_MS, type FetchLike } from "@marketplace/api-client";
import {
  createServerWakeTracker,
  SERVER_IDLE_SLEEP_MS,
  WAKE_BANNER_DELAY_MS,
  WAKING_TIMEOUT_MS,
} from "./serverWake";

function deferredFetch() {
  let resolve: (response: Response) => void = () => undefined;
  const fetch: FetchLike = () =>
    new Promise<Response>((done) => {
      resolve = done;
    });
  return { fetch, respond: () => resolve({ status: 200 } as Response) };
}

describe("server wake tracker", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it("flags waking when the first request takes longer than 3 s", async () => {
    let now = 0;
    const tracker = createServerWakeTracker({ now: () => now });
    const { fetch, respond } = deferredFetch();
    const listener = jest.fn();
    tracker.subscribe(listener);

    expect(tracker.timeoutMs()).toBe(WAKING_TIMEOUT_MS);
    const pending = tracker.wrapFetch(fetch)("https://api.test/config", {});
    jest.advanceTimersByTime(WAKE_BANNER_DELAY_MS - 1);
    expect(tracker.isWaking()).toBe(false);
    jest.advanceTimersByTime(1);
    expect(tracker.isWaking()).toBe(true);

    now = 5_000;
    respond();
    await pending;

    expect(tracker.isWaking()).toBe(false);
    expect(listener).toHaveBeenCalledTimes(2);
    expect(tracker.timeoutMs()).toBe(DEFAULT_TIMEOUT_MS);
  });

  it("does not flag fast responses", async () => {
    const tracker = createServerWakeTracker();
    const { fetch, respond } = deferredFetch();
    const pending = tracker.wrapFetch(fetch)("https://api.test/config", {});
    respond();
    await pending;
    jest.advanceTimersByTime(WAKE_BANNER_DELAY_MS * 2);

    expect(tracker.isWaking()).toBe(false);
  });

  it("assumes the server sleeps again after a long idle period", async () => {
    let now = 0;
    const tracker = createServerWakeTracker({ now: () => now });
    const { fetch, respond } = deferredFetch();
    const pending = tracker.wrapFetch(fetch)("https://api.test/config", {});
    respond();
    await pending;
    expect(tracker.timeoutMs()).toBe(DEFAULT_TIMEOUT_MS);

    now = SERVER_IDLE_SLEEP_MS + 1;
    expect(tracker.timeoutMs()).toBe(WAKING_TIMEOUT_MS);
  });
});
