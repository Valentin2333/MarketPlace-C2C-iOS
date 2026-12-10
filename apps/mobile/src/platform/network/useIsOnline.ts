import { useEffect, useState } from "react";
import { subscribeToConnectivity } from "./connectivity";

function initialOnline(): boolean {
  if (typeof navigator === "undefined") return true;
  return navigator.onLine !== false;
}

export function useIsOnline(): boolean {
  const [online, setOnline] = useState(initialOnline);
  useEffect(() => subscribeToConnectivity(setOnline), []);
  return online;
}
