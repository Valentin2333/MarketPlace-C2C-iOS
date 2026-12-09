import type { ReactNode } from "react";

export { describeApiError } from "./errors";

export type AppProvidersProps = {
  children: ReactNode;
};

export function AppProviders({ children }: AppProvidersProps) {
  return children;
}
