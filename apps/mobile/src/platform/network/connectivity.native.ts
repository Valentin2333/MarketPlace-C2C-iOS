import NetInfo from "@react-native-community/netinfo";
import type { SubscribeToConnectivity } from "./connectivity.types";

export const subscribeToConnectivity: SubscribeToConnectivity = (listener) =>
  NetInfo.addEventListener((state) => listener(state.isConnected !== false));
