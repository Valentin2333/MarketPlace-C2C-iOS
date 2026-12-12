import { zodResolver } from "@hookform/resolvers/zod";
import { useLogin, useResendVerification } from "@marketplace/api-client/query";
import { type LoginFormValues, loginFormSchema } from "@marketplace/shared";
import { type Href, Redirect, useRouter } from "expo-router";
import type { ComponentRef } from "react";
import { useRef, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import type { TextInput } from "react-native";
import { View } from "react-native";
import { useSession } from "@/features/session";
import { haptics } from "@/platform/haptics";
import { useIsOnline } from "@/platform/network";
import { BrandMark, Button, KeyboardScreen, TextField } from "@/ui";
import { AuthHeader } from "../components/AuthHeader";
import { FormBanner, type FormNotice } from "../components/FormBanner";
import { InlineLink } from "../components/InlineLink";
import { LegalLinks } from "../components/LegalLinks";
import { SocialSignIn, useSocialButtons } from "../components/SocialSignIn";
import { PROFILE_PATH, useCompleteSignIn } from "../hooks/useCompleteSignIn";
import { useCountdown } from "../hooks/useCountdown";
import { useTurnstileGate } from "../hooks/useTurnstileGate";
import { authCopy } from "../model/copy";
import {
  authErrorView,
  formatClock,
  isTurnstileError,
  turnstileMessage,
} from "../model/errors";
import { fieldMessage } from "../model/forms";
import { TurnstileSlot } from "../turnstile/TurnstileSlot";

export type LoginScreenProps = {
  returnTo: string | null;
  email: string | null;
};

export function LoginScreen({ returnTo, email }: LoginScreenProps) {
  const router = useRouter();
  const { status } = useSession();
  const online = useIsOnline();
  const login = useLogin();
  const resend = useResendVerification();
  const turnstile = useTurnstileGate();
  const countdown = useCountdown();
  const social = useSocialButtons();
  const googleAvailable = social.google;
  const { complete, completing } = useCompleteSignIn(returnTo);
  const [notice, setNotice] = useState<FormNotice | null>(null);
  const passwordRef = useRef<ComponentRef<typeof TextInput>>(null);

  const { control, handleSubmit, getValues, formState } =
    useForm<LoginFormValues>({
      resolver: zodResolver(loginFormSchema),
      defaultValues: { email: email ?? "", password: "" },
    });

  if (status === "signedIn" && !completing.current) {
    return <Redirect href={PROFILE_PATH as Href} />;
  }

  const onResend = async () => {
    const address = getValues("email").trim();
    if (!address) return;
    try {
      await resend.mutateAsync({ email: address });
      haptics.notify("success");
      setNotice({ tone: "success", message: authCopy.resent });
    } catch (error) {
      haptics.notify("error");
      setNotice({ tone: "danger", message: authErrorView(error).message });
    }
  };

  const fail = (error: unknown) => {
    haptics.notify("error");
    turnstile.reset();
    const view = authErrorView(error);
    if (view.code === "EMAIL_NOT_VERIFIED") {
      setNotice({
        tone: "warning",
        message: authCopy.notVerified,
        action: { label: authCopy.resend, onPress: onResend },
      });
      return;
    }
    if (view.status === 401) {
      setNotice({
        tone: "danger",
        message: googleAvailable
          ? `${authCopy.badCredentials} ${authCopy.googleHint}`
          : authCopy.badCredentials,
      });
      return;
    }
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
      return;
    }
    if (isTurnstileError(view)) {
      setNotice({ tone: "danger", message: turnstileMessage(view) });
      return;
    }
    setNotice({ tone: "danger", message: view.message });
  };

  const onSubmit = handleSubmit(
    async (values) => {
      setNotice(null);
      if (turnstile.unavailable) {
        haptics.notify("error");
        setNotice({ tone: "danger", message: authCopy.turnstileUnavailable });
        return;
      }
      if (turnstile.waiting) {
        haptics.notify("error");
        setNotice({ tone: "warning", message: authCopy.turnstileWait });
        return;
      }
      try {
        const session = await login.mutateAsync({
          email: values.email.trim(),
          password: values.password,
          ...(turnstile.token ? { turnstileToken: turnstile.token } : {}),
        });
        await complete(null, session.user);
      } catch (error) {
        fail(error);
      }
    },
    () => haptics.notify("error"),
  );

  const busy = formState.isSubmitting;
  const offlineNotice: FormNotice | null = online
    ? null
    : { tone: "warning", message: authCopy.offlineAction };

  return (
    <KeyboardScreen
      padded
      contentContainerClassName="w-full max-w-[440px] gap-5 self-center"
    >
      <View className="gap-4 pt-2">
        <BrandMark size={56} />
        <AuthHeader
          title={authCopy.loginTitle}
          subtitle={authCopy.loginSubtitle}
        />
      </View>
      <SocialSignIn
        buttons={social}
        disabled={!online || busy}
        complete={complete}
        onNotice={setNotice}
      />
      <FormBanner notice={notice ?? offlineNotice} />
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
            returnKeyType="next"
            submitBehavior="submit"
            onSubmitEditing={() => passwordRef.current?.focus()}
          />
        )}
      />
      <Controller
        control={control}
        name="password"
        render={({ field, fieldState }) => (
          <TextField
            label="Password"
            name={field.name}
            ref={(node) => {
              field.ref(node);
              passwordRef.current = node;
            }}
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={fieldMessage(fieldState.error?.message)}
            secure
            textContentType="password"
            autoComplete="current-password"
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="go"
            onSubmitEditing={() => void onSubmit()}
          />
        )}
      />
      <TurnstileSlot
        gate={turnstile}
        onError={() =>
          setNotice({ tone: "danger", message: authCopy.turnstileFailed })
        }
      />
      <Button
        label={
          countdown.active
            ? authCopy.tryAgainIn(formatClock(countdown.remainingMs))
            : "Log in"
        }
        size="large"
        fullWidth
        loading={busy}
        disabled={!online || countdown.active || turnstile.unavailable}
        onPress={() => void onSubmit()}
        testID="login-submit"
      />
      <View className="items-center gap-1">
        <Button
          label={authCopy.forgotPassword}
          variant="plain"
          size="small"
          className="self-center"
          onPress={() =>
            router.push({
              pathname: "/forgot-password",
              params: getValues("email").trim()
                ? { email: getValues("email").trim() }
                : {},
            } as Href)
          }
        />
        <InlineLink
          prompt={authCopy.newHere}
          label="Create account"
          onPress={() =>
            router.push({
              pathname: "/register",
              params: returnTo ? { returnTo } : {},
            } as Href)
          }
        />
      </View>
      <LegalLinks />
    </KeyboardScreen>
  );
}
