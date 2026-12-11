import { useResendVerification } from "@marketplace/api-client/query";
import { type Href, useRouter } from "expo-router";
import { useState } from "react";
import { Platform, View } from "react-native";
import { haptics } from "@/platform/haptics";
import { openUrl } from "@/platform/linking";
import { useIsOnline } from "@/platform/network";
import { Button, Icon, ScreenScroll, Text } from "@/ui";
import { FormBanner, type FormNotice } from "../components/FormBanner";
import { useCountdown } from "../hooks/useCountdown";
import { authCopy } from "../model/copy";
import { authErrorView, formatClock } from "../model/errors";
import type { CheckEmailReason } from "../model/params";

export const RESEND_COOLDOWN_MS = 60_000;

export type CheckEmailScreenProps = {
  email: string | null;
  reason: CheckEmailReason;
};

export function CheckEmailScreen({ email, reason }: CheckEmailScreenProps) {
  const router = useRouter();
  const online = useIsOnline();
  const resend = useResendVerification();
  const countdown = useCountdown();
  const [notice, setNotice] = useState<FormNotice | null>(
    reason === "notSent"
      ? { tone: "warning", message: authCopy.emailNotSent }
      : null,
  );

  const onResend = async () => {
    if (!email) return;
    setNotice(null);
    try {
      await resend.mutateAsync({ email });
      haptics.notify("success");
      countdown.start(RESEND_COOLDOWN_MS);
      setNotice({ tone: "success", message: authCopy.resent });
    } catch (error) {
      haptics.notify("error");
      const view = authErrorView(error);
      if (view.status === 429) countdown.start(view.retryAfterMs ?? 60_000);
      setNotice({ tone: "danger", message: view.message });
    }
  };

  const resendLabel = countdown.active
    ? `${authCopy.resendEmail} (${formatClock(countdown.remainingMs)})`
    : authCopy.resendEmail;

  return (
    <ScreenScroll
      padded
      contentContainerClassName="w-full max-w-[440px] gap-5 self-center"
    >
      <View className="items-center gap-4 pt-6">
        <View className="h-20 w-20 items-center justify-center rounded-full bg-tint-muted">
          <Icon name="mail" size={36} color="tint" />
        </View>
        <Text
          variant="title1"
          weight="bold"
          align="center"
          accessibilityRole="header"
        >
          {authCopy.checkEmailTitle}
        </Text>
        <Text tone="secondary" align="center">
          {email
            ? authCopy.checkEmailBody(email)
            : authCopy.checkEmailNoAddress}
        </Text>
      </View>
      <FormBanner
        notice={
          notice ??
          (online ? null : { tone: "warning", message: authCopy.offlineAction })
        }
      />
      <View className="gap-3">
        {Platform.OS === "ios" ? (
          <Button
            label={authCopy.openMail}
            size="large"
            fullWidth
            icon="mail"
            onPress={() => void openUrl("message://")}
          />
        ) : null}
        {email ? (
          <Button
            label={resendLabel}
            variant="tinted"
            size="large"
            fullWidth
            loading={resend.isPending}
            disabled={!online || countdown.active}
            onPress={() => void onResend()}
            testID="resend-email"
          />
        ) : null}
        <Button
          label={authCopy.backToLogin}
          variant="plain"
          size="large"
          fullWidth
          onPress={() =>
            router.dismissTo({
              pathname: "/login",
              params: email ? { email } : {},
            } as Href)
          }
        />
      </View>
    </ScreenScroll>
  );
}
