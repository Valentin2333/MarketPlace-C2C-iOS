import { type Href, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { DEFAULT_RETURN_TO, useAuthActions } from "@/features/session";
import { haptics } from "@/platform/haptics";
import { showActionMenu, showToast } from "@/ui";
import { profileCopy } from "../model/copy";

export function useSignOut() {
  const router = useRouter();
  const { signOut } = useAuthActions();
  const [busy, setBusy] = useState(false);

  const run = useCallback(async () => {
    setBusy(true);
    const pending = signOut();
    router.replace(DEFAULT_RETURN_TO as Href);
    let failed = false;
    try {
      await pending;
    } catch {
      failed = true;
    } finally {
      setBusy(false);
    }
    haptics.notify(failed ? "warning" : "success");
    showToast(
      failed
        ? { message: profileCopy.loggedOutOffline, tone: "info" }
        : { message: profileCopy.loggedOut, tone: "neutral" },
    );
  }, [router, signOut]);

  const confirmSignOut = useCallback(() => {
    haptics.notify("warning");
    showActionMenu({
      title: profileCopy.logOutConfirm,
      message: profileCopy.logOutMessage,
      actions: [
        {
          key: "logout",
          label: "Log out",
          destructive: true,
          onPress: () => void run(),
        },
      ],
    });
  }, [run]);

  return { confirmSignOut, busy };
}
