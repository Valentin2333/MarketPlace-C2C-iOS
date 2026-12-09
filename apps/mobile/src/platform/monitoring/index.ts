import * as Sentry from "@sentry/react-native";
import { env } from "@/config/env";
import { scrub } from "./scrub";

export type MonitoringConfig = {
  dsn: string | undefined;
  environment: string;
  isDev: boolean;
};

export type Breadcrumb = {
  category: string;
  message: string;
  level?: "debug" | "info" | "warning" | "error";
  data?: Record<string, unknown>;
};

let enabled = false;

export function initMonitoring(
  config: MonitoringConfig = {
    dsn: env.sentryDsn,
    environment: env.appEnv,
    isDev: __DEV__,
  },
): boolean {
  if (enabled || config.dsn === undefined || config.isDev) return enabled;
  Sentry.init({
    dsn: config.dsn,
    environment: config.environment,
    sendDefaultPii: false,
    beforeSend: (event) => scrub(event),
    beforeBreadcrumb: (breadcrumb) => scrub(breadcrumb),
  });
  enabled = true;
  return enabled;
}

export function isMonitoringEnabled(): boolean {
  return enabled;
}

export function captureError(
  error: unknown,
  context?: Record<string, unknown>,
): void {
  if (!enabled) return;
  Sentry.captureException(
    error,
    context ? { extra: scrub(context) } : undefined,
  );
}

export function addBreadcrumb(breadcrumb: Breadcrumb): void {
  if (!enabled) return;
  Sentry.addBreadcrumb(breadcrumb);
}

export const withMonitoring = Sentry.wrap;
