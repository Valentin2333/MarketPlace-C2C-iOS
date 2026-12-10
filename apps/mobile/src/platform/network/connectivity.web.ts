import type { SubscribeToConnectivity } from "./connectivity.types";

export const subscribeToConnectivity: SubscribeToConnectivity = (listener) => {
  const online = () => listener(true);
  const offline = () => listener(false);
  window.addEventListener("online", online);
  window.addEventListener("offline", offline);
  return () => {
    window.removeEventListener("online", online);
    window.removeEventListener("offline", offline);
  };
};
