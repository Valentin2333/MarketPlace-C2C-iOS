export type LogValue = string | number | boolean | null | readonly string[];

export type LogData = Readonly<Record<string, LogValue>>;

export interface ApiLogger {
  debug?(event: string, data: LogData): void;
  info?(event: string, data: LogData): void;
  warn?(event: string, data: LogData): void;
  error?(event: string, data: LogData): void;
}

export type LogLevel = "debug" | "info" | "warn" | "error";

export function createLog(logger: ApiLogger | undefined) {
  return (level: LogLevel, event: string, data: LogData = {}): void => {
    try {
      logger?.[level]?.(event, data);
    } catch {
      return;
    }
  };
}

export type Log = ReturnType<typeof createLog>;
