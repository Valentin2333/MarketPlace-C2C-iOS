import type { ReactNode } from "react";
import { FullWindowOverlay } from "react-native-screens";

export function ToastLayer({ children }: { children: ReactNode }) {
  return <FullWindowOverlay>{children}</FullWindowOverlay>;
}
