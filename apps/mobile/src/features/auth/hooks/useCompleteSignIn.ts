import type { AuthUser, TokenPair } from "@marketplace/shared";
import { type Href, useRouter } from "expo-router";
import { useCallback, useRef } from "react";
import { useAuthActions } from "@/features/session";
import { haptics } from "@/platform/haptics";

export const PROFILE_PATH = "/profile";

export function useCompleteSignIn(returnTo: string | null) {
  const router = useRouter();
  const { signIn } = useAuthActions();
  const completing = useRef(false);

  const complete = useCallback(
    async (tokens: TokenPair | null, user: AuthUser) => {
      completing.current = true;
      await signIn(tokens, user);
      haptics.notify("success");
      if (user.role === "banned") return;
      router.dismissTo((returnTo ?? PROFILE_PATH) as Href);
    },
    [router, signIn, returnTo],
  );

  return { complete, completing };
}
