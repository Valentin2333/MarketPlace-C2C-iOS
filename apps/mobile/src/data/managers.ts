import { focusManager, onlineManager } from "@tanstack/react-query";
import { subscribeToAppState } from "@/platform/app-state";
import { subscribeToConnectivity } from "@/platform/network";

let bound = false;

export function bindQueryManagers(): void {
  if (bound) return;
  bound = true;
  onlineManager.setEventListener((setOnline) =>
    subscribeToConnectivity(setOnline),
  );
  focusManager.setEventListener((setFocused) =>
    subscribeToAppState((state) => setFocused(state === "active")),
  );
}
