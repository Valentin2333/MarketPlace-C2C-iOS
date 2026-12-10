import { createContext, useContext } from "react";

export type ErrorKind =
  | "offline"
  | "network"
  | "timeout"
  | "validation"
  | "unauthorized"
  | "forbidden"
  | "not_found"
  | "conflict"
  | "payload_too_large"
  | "rate_limited"
  | "server"
  | "storage_full"
  | "contract"
  | "unknown";

export type ErrorDescription = { kind: ErrorKind; serverMessage?: string };

export type ErrorDescriber = (error: unknown) => ErrorDescription;

export const describeUnknownError: ErrorDescriber = () => ({ kind: "unknown" });

export const ErrorDescriberContext =
  createContext<ErrorDescriber>(describeUnknownError);

export function useErrorDescriber(): ErrorDescriber {
  return useContext(ErrorDescriberContext);
}
