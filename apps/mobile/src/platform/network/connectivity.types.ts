export type ConnectivityListener = (online: boolean) => void;

export type SubscribeToConnectivity = (
  listener: ConnectivityListener,
) => () => void;
