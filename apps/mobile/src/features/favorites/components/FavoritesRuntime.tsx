import {
  favoriteIdsOptions,
  useApiClient,
  useToggleFavorite,
} from "@marketplace/api-client/query";
import { useQueryClient } from "@tanstack/react-query";
import { usePathname } from "expo-router";
import {
  type ReactNode,
  useEffect,
  useEffectEvent,
  useMemo,
  useRef,
} from "react";
import {
  LOGIN_PATH,
  REGISTER_PATH,
  type SessionStatus,
  useRequireAuth,
  useSession,
} from "@/features/session";
import { haptics } from "@/platform/haptics";
import { showToast } from "@/ui";
import { useReportFavoriteError } from "../hooks/useFavorite";
import { useIsOnline } from "../hooks/useIsOnline";
import { favoritesCopy } from "../model/copy";
import { type AuthGate, AuthGateContext } from "../model/gate";
import { clearPendingFavorite, takePendingFavorite } from "../model/intent";

function isAuthPath(pathname: string): boolean {
  return pathname === LOGIN_PATH || pathname === REGISTER_PATH;
}

function useFavoriteIntentReplay(status: SessionStatus, pathname: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  const reportError = useReportFavoriteError();
  const { mutateAsync } = useToggleFavorite();
  const previousStatus = useRef(status);
  const inAuth = isAuthPath(pathname);
  const wasInAuth = useRef(inAuth);

  const replay = useEffectEvent(async (listingId: string) => {
    try {
      const ids = await queryClient.fetchQuery(favoriteIdsOptions(api));
      if (!ids.includes(listingId)) {
        await mutateAsync({ listingId, favorite: true });
        haptics.notify("success");
      }
      showToast({ message: favoritesCopy.added, tone: "success" });
    } catch (error) {
      await reportError(error, listingId, true);
    }
  });

  useEffect(() => {
    const before = previousStatus.current;
    previousStatus.current = status;
    if (before === status) return;
    if (before === "signedOut" && status === "signedIn") {
      const listingId = takePendingFavorite();
      if (listingId) replay(listingId);
      return;
    }
    if (before === "restoring" && status === "signedOut") return;
    clearPendingFavorite();
  }, [status]);

  const abandon = useEffectEvent(() => {
    if (status !== "signedIn") clearPendingFavorite();
  });
  useEffect(() => {
    const was = wasInAuth.current;
    wasInAuth.current = inAuth;
    if (was && !inAuth) abandon();
  }, [inAuth]);
}

export function FavoritesRuntime({ children }: { children: ReactNode }) {
  const { status } = useSession();
  const online = useIsOnline();
  const requireAuth = useRequireAuth();
  const pathname = usePathname();
  const latest = useRef({ status, online, requireAuth });
  useEffect(() => {
    latest.current = { status, online, requireAuth };
  }, [status, online, requireAuth]);

  useFavoriteIntentReplay(status, pathname);

  const gate = useMemo<AuthGate>(
    () => ({
      isSignedIn: () => latest.current.status === "signedIn",
      isOnline: () => latest.current.online,
      requireAuth: (returnTo) =>
        latest.current.requireAuth(returnTo ? { returnTo } : undefined),
    }),
    [],
  );

  return <AuthGateContext value={gate}>{children}</AuthGateContext>;
}
