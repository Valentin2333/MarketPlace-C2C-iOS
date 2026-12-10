import type { ComponentType } from "react";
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

type SentryModule = typeof import("@sentry/react-native");

let enabled = false;
let sentry: SentryModule | undefined;

export function initMonitoring(
  config: MonitoringConfig = {
    dsn: env.sentryDsn,
    environment: env.appEnv,
    isDev: __DEV__,
  },
): boolean {
  if (enabled || config.dsn === undefined || config.isDev) return enabled;
  enabled = true;
  const { dsn, environment } = config;
  void import("@sentry/react-native")
    .then((module) => {
      module.init({
        dsn,
        environment,
        sendDefaultPii: false,
        beforeSend: (event) => scrub(event),
        beforeBreadcrumb: (breadcrumb) => scrub(breadcrumb),
      });
      sentry = module;
    })
    .catch(() => {
      enabled = false;
    });
  return enabled;
}

export function isMonitoringEnabled(): boolean {
  return enabled;
}

export function captureError(
  error: unknown,
  context?: Record<string, unknown>,
): void {
  if (!enabled || sentry === undefined) return;
  sentry.captureException(
    error,
    context ? { extra: scrub(context) } : undefined,
  );
}

export function addBreadcrumb(breadcrumb: Breadcrumb): void {
  if (!enabled || sentry === undefined) return;
  sentry.addBreadcrumb(breadcrumb);
}

export function withMonitoring<P extends object>(
  component: ComponentType<P>,
): ComponentType<P> {
  return component;
}
