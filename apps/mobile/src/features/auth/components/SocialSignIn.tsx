import { useGoogleLogin } from "@marketplace/api-client/query";
import type { AuthUser, TokenPair } from "@marketplace/shared";
import { useState } from "react";
import { Platform, View } from "react-native";
import { env } from "@/config/env";
import { useFeatureFlags } from "@/data";
import { appleAuth } from "@/platform/apple-auth";
import { googleClientIdFor, useGoogleIdToken } from "@/platform/google-auth";
import { haptics } from "@/platform/haptics";
import { radii, useColorSchemeName } from "@/theme";
import { Button, Text } from "@/ui";
import { useAppleAvailable } from "../hooks/useAppleAvailable";
import {
  AppleAuthRequestError,
  requestAppleSession,
} from "../model/appleSignIn";
import { authCopy } from "../model/copy";
import { authErrorView, formatClock } from "../model/errors";
import { resolveSocialButtons, type SocialButtons } from "../model/social";
import type { FormNotice } from "./FormBanner";

const SOCIAL_BUTTON_HEIGHT = 50;

type Complete = (tokens: TokenPair | null, user: AuthUser) => Promise<void>;

export type SocialSignInProps = {
  disabled: boolean;
  complete: Complete;
  onNotice: (notice: FormNotice | null) => void;
};

const googleIds = {
  iosClientId: env.googleIosClientId,
  webClientId: env.googleWebClientId,
};

export function useSocialButtons(): SocialButtons {
  const apple = useAppleAvailable();
  const { googleSignIn } = useFeatureFlags();
  const googleConfigured =
    googleSignIn && googleClientIdFor(googleIds) !== undefined;
  return resolveSocialButtons(Platform.OS, apple, googleConfigured);
}

function rateLimitNotice(error: unknown): FormNotice {
  const view = authErrorView(error);
  const clock = formatClock(view.retryAfterMs ?? 60_000);
  return {
    tone: "danger",
    message: authCopy.rateLimited(
      view.message === authCopy.genericError
        ? authCopy.rateLimitedDefault
        : view.message,
      clock,
    ),
  };
}

function GoogleButton({ disabled, complete, onNotice }: SocialSignInProps) {
  const google = useGoogleIdToken(googleIds);
  const login = useGoogleLogin();
  const [busy, setBusy] = useState(false);

  const onPress = async () => {
    onNotice(null);
    setBusy(true);
    try {
      const result = await google.signIn();
      if (result.type === "cancel") return;
      if (result.type === "error") {
        haptics.notify("error");
        onNotice({ tone: "danger", message: authCopy.googleFailed });
        return;
      }
      const session = await login.mutateAsync({ credential: result.idToken });
      await complete(null, session.user);
    } catch (error) {
      haptics.notify("error");
      const view = authErrorView(error);
      if (view.status === 429) onNotice(rateLimitNotice(error));
      else if (view.status === 403) {
        onNotice({ tone: "danger", message: authCopy.googleUnverified });
      } else if (view.status === 401) {
        onNotice({ tone: "danger", message: authCopy.googleFailed });
      } else onNotice({ tone: "danger", message: view.message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Button
      label={authCopy.continueWithGoogle}
      variant="tinted"
      size="large"
      fullWidth
      loading={busy}
      disabled={disabled || !google.ready}
      onPress={onPress}
      testID="google-sign-in"
    />
  );
}

function AppleButton({ disabled, complete, onNotice }: SocialSignInProps) {
  const scheme = useColorSchemeName();
  const [busy, setBusy] = useState(false);
  const AppleSignInButton = appleAuth.Button;
  if (!AppleSignInButton) return null;

  const onPress = async () => {
    if (disabled || busy) return;
    onNotice(null);
    setBusy(true);
    try {
      const result = await appleAuth.signIn();
      if (result.type === "cancel") return;
      if (result.type === "error") {
        haptics.notify("error");
        onNotice({ tone: "danger", message: authCopy.appleFailed });
        return;
      }
      const session = await requestAppleSession(env.apiUrl, {
        identityToken: result.identityToken,
        authorizationCode: result.authorizationCode,
        nonce: result.nonce,
        fullName: result.fullName,
      });
      await complete(
        {
          accessToken: session.accessToken,
          refreshToken: session.refreshToken,
        },
        session.user,
      );
    } catch (error) {
      haptics.notify("error");
      if (error instanceof AppleAuthRequestError && error.status === 429) {
        onNotice({
          tone: "danger",
          message: authCopy.rateLimited(
            error.message || authCopy.rateLimitedDefault,
            formatClock(error.retryAfterMs ?? 60_000),
          ),
        });
      } else if (
        error instanceof AppleAuthRequestError &&
        error.status === 403
      ) {
        onNotice({ tone: "danger", message: authCopy.appleUnverified });
      } else {
        onNotice({ tone: "danger", message: authCopy.appleFailed });
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <View
      testID="apple-sign-in"
      className={disabled || busy ? "opacity-50" : undefined}
      pointerEvents={disabled || busy ? "none" : "auto"}
    >
      <AppleSignInButton
        onPress={onPress}
        dark={scheme === "dark"}
        height={SOCIAL_BUTTON_HEIGHT}
        cornerRadius={radii.lg}
        accessibilityLabel={authCopy.continueWithApple}
      />
    </View>
  );
}

export function SocialSignIn({
  buttons,
  ...props
}: SocialSignInProps & { buttons: SocialButtons }) {
  const { ready, apple, google } = buttons;
  if (!ready || (!apple && !google)) return null;
  return (
    <View className="gap-3">
      {apple ? <AppleButton {...props} /> : null}
      {google ? <GoogleButton {...props} /> : null}
      <View className="flex-row items-center gap-3 py-1">
        <View className="h-px flex-1 bg-separator" />
        <Text variant="footnote" tone="secondary">
          {authCopy.or}
        </Text>
        <View className="h-px flex-1 bg-separator" />
      </View>
    </View>
  );
}
