import { AppState } from "react-native";

export type AppLifecycleState = "active" | "background" | "inactive";

function normalize(status: string | null | undefined): AppLifecycleState {
  if (status === "active") return "active";
  if (status === "inactive") return "inactive";
  return "background";
}

export function currentAppState(): AppLifecycleState {
  return normalize(AppState.currentState);
}

export function subscribeToAppState(
  listener: (state: AppLifecycleState) => void,
): () => void {
  const subscription = AppState.addEventListener("change", (status) =>
    listener(normalize(status)),
  );
  return () => subscription.remove();
}
