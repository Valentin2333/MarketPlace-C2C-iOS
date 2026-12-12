import { zodResolver } from "@hookform/resolvers/zod";
import { useApiClient } from "@marketplace/api-client/query";
import {
  type ForgotPasswordFormValues,
  forgotPasswordFormSchema,
} from "@marketplace/shared";
import { type Href, useRouter } from "expo-router";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { View } from "react-native";
import { haptics } from "@/platform/haptics";
import { useIsOnline } from "@/platform/network";
import { BrandMark, Button, Icon, KeyboardScreen, Text, TextField } from "@/ui";
import { AuthHeader } from "../components/AuthHeader";
import { FormBanner, type FormNotice } from "../components/FormBanner";
import { InlineLink } from "../components/InlineLink";
import { useCountdown } from "../hooks/useCountdown";
import { authCopy } from "../model/copy";
import { authErrorView, formatClock } from "../model/errors";
import { fieldMessage } from "../model/forms";

export type ForgotPasswordScreenProps = {
  email: string | null;
};

export function ForgotPasswordScreen({ email }: ForgotPasswordScreenProps) {
  const router = useRouter();
  const api = useApiClient();
  const online = useIsOnline();
  const countdown = useCountdown();
  const [notice, setNotice] = useState<FormNotice | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);

  const { control, handleSubmit, formState } =
    useForm<ForgotPasswordFormValues>({
      resolver: zodResolver(forgotPasswordFormSchema),
      defaultValues: { email: email ?? "" },
    });

  const backToLogin = () =>
    router.dismissTo({
      pathname: "/login",
      params: sentTo ? { email: sentTo } : {},
    } as Href);

  const onSubmit = handleSubmit(
    async (values) => {
      setNotice(null);
      const address = values.email.trim();
      try {
        await api.auth.requestPasswordReset({ email: address });
        haptics.notify("success");
        setSentTo(address);
      } catch (error) {
        haptics.notify("error");
        const view = authErrorView(error);
        if (view.status === 429) {
          const wait = view.retryAfterMs ?? 60_000;
          countdown.start(wait);
          setNotice({
            tone: "danger",
            message: authCopy.rateLimited(
              view.message === authCopy.genericError
                ? authCopy.rateLimitedDefault
                : view.message,
              formatClock(wait),
            ),
          });
        } else if (view.kind === "server") {
          setNotice({ tone: "danger", message: authCopy.forgotSendFailed });
        } else {
          setNotice({ tone: "danger", message: view.message });
        }
      }
    },
    () => haptics.notify("error"),
  );

  if (sentTo) {
    return (
      <KeyboardScreen
        padded
        contentContainerClassName="w-full max-w-[440px] gap-5 self-center"
      >
        <View className="items-center gap-4 pt-6">
          <View className="h-20 w-20 items-center justify-center rounded-full bg-tint-muted">
            <Icon name="mail" size={36} color="tint" />
          </View>
          <Text
            variant="title2"
            weight="bold"
            align="center"
            accessibilityRole="header"
          >
            {authCopy.checkEmailTitle}
          </Text>
          <Text
            tone="secondary"
            align="center"
            accessibilityLiveRegion="polite"
          >
            {authCopy.forgotSent(sentTo)}
          </Text>
        </View>
        <Button
          label={authCopy.backToLogin}
          size="large"
          fullWidth
          onPress={backToLogin}
        />
      </KeyboardScreen>
    );
  }

  return (
    <KeyboardScreen
      padded
      contentContainerClassName="w-full max-w-[440px] gap-5 self-center"
    >
      <View className="gap-4 pt-2">
        <BrandMark size={56} />
        <AuthHeader
          title={authCopy.forgotTitle}
          subtitle={authCopy.forgotBody}
        />
      </View>
      <FormBanner
        notice={
          notice ??
          (online ? null : { tone: "warning", message: authCopy.offlineAction })
        }
      />
      <Controller
        control={control}
        name="email"
        render={({ field, fieldState }) => (
          <TextField
            label="Email"
            name={field.name}
            ref={field.ref}
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={fieldMessage(fieldState.error?.message)}
            placeholder="you@example.com"
            keyboardType="email-address"
            textContentType="emailAddress"
            autoComplete="email"
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="send"
            onSubmitEditing={() => void onSubmit()}
          />
        )}
      />
      <Button
        label={
          countdown.active
            ? authCopy.tryAgainIn(formatClock(countdown.remainingMs))
            : authCopy.sendResetLink
        }
        size="large"
        fullWidth
        loading={formState.isSubmitting}
        disabled={!online || countdown.active}
        onPress={() => void onSubmit()}
        testID="forgot-submit"
      />
      <InlineLink
        prompt={authCopy.rememberedIt}
        label="Log in"
        onPress={backToLogin}
      />
    </KeyboardScreen>
  );
}
