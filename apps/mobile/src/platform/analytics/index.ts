import { env } from "@/config/env";

export type AnalyticsProps = Record<string, string | number | boolean | null>;

export interface Analytics {
  track(event: string, props?: AnalyticsProps): void;
  screen(name: string, props?: AnalyticsProps): void;
  identify(userId: string): void;
  reset(): void;
}

export type AnalyticsAdapter = "none" | "console";

const noop = (): void => undefined;

export const noopAnalytics: Analytics = {
  track: noop,
  screen: noop,
  identify: noop,
  reset: noop,
};

export function createConsoleAnalytics(
  log: (...values: unknown[]) => void = console.log,
): Analytics {
  return {
    track: (event, props) => log("[analytics] track", event, props ?? {}),
    screen: (name, props) => log("[analytics] screen", name, props ?? {}),
    identify: (userId) => log("[analytics] identify", userId),
    reset: () => log("[analytics] reset"),
  };
}

export function createAnalytics(adapter: AnalyticsAdapter): Analytics {
  return adapter === "console" ? createConsoleAnalytics() : noopAnalytics;
}

export const analytics = createAnalytics(env.analytics);
