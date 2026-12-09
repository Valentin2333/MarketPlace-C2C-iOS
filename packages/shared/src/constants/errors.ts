export const ERROR_CODES = {
  EMAIL_NOT_VERIFIED: "EMAIL_NOT_VERIFIED",
  ACCOUNT_BANNED: "ACCOUNT_BANNED",
  USER_BLOCKED: "USER_BLOCKED",
  CONTENT_REJECTED: "CONTENT_REJECTED",
} as const;

export type ErrorCode = (typeof ERROR_CODES)[keyof typeof ERROR_CODES];

export const LIVE_ERROR_CODES: readonly ErrorCode[] = [
  ERROR_CODES.EMAIL_NOT_VERIFIED,
];

export const PLANNED_ERROR_CODES: readonly ErrorCode[] = [
  ERROR_CODES.ACCOUNT_BANNED,
  ERROR_CODES.USER_BLOCKED,
  ERROR_CODES.CONTENT_REJECTED,
];

export function isKnownErrorCode(value: unknown): value is ErrorCode {
  return (
    typeof value === "string" &&
    (Object.values(ERROR_CODES) as string[]).includes(value)
  );
}

export const WS_CLOSE_CODES = {
  NORMAL: 1000,
  GOING_AWAY: 1001,
  ABNORMAL: 1006,
  INTERNAL_ERROR: 1011,
  SERVICE_RESTART: 1012,
  TOKEN_INVALID: 4401,
  FORBIDDEN: 4403,
} as const;
