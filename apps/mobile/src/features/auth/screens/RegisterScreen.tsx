import { zodResolver } from "@hookform/resolvers/zod";
import { useRegister } from "@marketplace/api-client/query";
import {
  type RegisterFormValues,
  registerFormSchema,
} from "@marketplace/shared";
import { type Href, Redirect, useRouter } from "expo-router";
import type { ComponentRef } from "react";
import { useRef, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { type TextInput, View } from "react-native";
import { useSession } from "@/features/session";
import { haptics } from "@/platform/haptics";
import { useIsOnline } from "@/platform/network";
import { BrandMark, Button, KeyboardScreen, Text, TextField } from "@/ui";
import { AuthHeader } from "../components/AuthHeader";
import { FormBanner, type FormNotice } from "../components/FormBanner";
import { InlineLink } from "../components/InlineLink";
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

export type RegisterScreenProps = {
  returnTo: string | null;
};

type FieldName = keyof RegisterFormValues;

export function RegisterScreen({ returnTo }: RegisterScreenProps) {
  const router = useRouter();
  const { status } = useSession();
  const online = useIsOnline();
  const register = useRegister();
  const turnstile = useTurnstileGate();
  const social = useSocialButtons();
  const countdown = useCountdown();
  const { complete, completing } = useCompleteSignIn(returnTo);
  const [notice, setNotice] = useState<FormNotice | null>(null);
  const refs = {
    email: useRef<ComponentRef<typeof TextInput>>(null),
    password: useRef<ComponentRef<typeof TextInput>>(null),
    confirmPassword: useRef<ComponentRef<typeof TextInput>>(null),
  };

  const { control, handleSubmit, getValues, formState } =
    useForm<RegisterFormValues>({
      resolver: zodResolver(registerFormSchema),
      defaultValues: { name: "", email: "", password: "", confirmPassword: "" },
    });

  if (status === "signedIn" && !completing.current) {
    return <Redirect href={PROFILE_PATH as Href} />;
  }

  const goToCheckEmail = (email: string, reason: "registered" | "notSent") =>
    router.push({
      pathname: "/check-email",
      params: { email, reason },
    } as Href);

  const goToLogin = () =>
    router.push({
      pathname: "/login",
      params: {
        email: getValues("email").trim(),
        ...(returnTo ? { returnTo } : {}),
      },
    } as Href);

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
      const email = values.email.trim();
      try {
        await register.mutateAsync({
          email,
          password: values.password,
          name: values.name.trim(),
          ...(turnstile.token ? { turnstileToken: turnstile.token } : {}),
        });
        haptics.notify("success");
        goToCheckEmail(email, "registered");
      } catch (error) {
        haptics.notify("error");
        turnstile.reset();
        const view = authErrorView(error);
        if (view.status === 409) {
          setNotice({
            tone: "info",
            message: authCopy.emailTaken,
            action: { label: "Log in", onPress: goToLogin },
          });
        } else if (view.status === 429) {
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
        } else if (isTurnstileError(view)) {
          setNotice({ tone: "danger", message: turnstileMessage(view) });
        } else if (view.kind === "server") {
          goToCheckEmail(email, "notSent");
        } else {
          setNotice({ tone: "danger", message: view.message });
        }
      }
    },
    () => haptics.notify("error"),
  );

  const field = (
    name: FieldName,
    label: string,
    options: Partial<Parameters<typeof TextField>[0]>,
    next?: FieldName,
  ) => (
    <Controller
      control={control}
      name={name}
      render={({ field: input, fieldState }) => (
        <TextField
          label={label}
          name={input.name}
          ref={(node) => {
            input.ref(node);
            if (name !== "name") refs[name].current = node;
          }}
          value={input.value}
          onChangeText={input.onChange}
          onBlur={input.onBlur}
          error={fieldMessage(fieldState.error?.message)}
          autoCorrect={false}
          returnKeyType={next ? "next" : "go"}
          submitBehavior={next ? "submit" : "blurAndSubmit"}
          onSubmitEditing={() =>
            next && next !== "name"
              ? refs[next].current?.focus()
              : void onSubmit()
          }
          {...options}
        />
      )}
    />
  );

  const busy = formState.isSubmitting;

  return (
    <KeyboardScreen
      padded
      contentContainerClassName="w-full max-w-[440px] gap-5 self-center"
    >
      <View className="gap-4 pt-2">
        <BrandMark size={56} />
        <AuthHeader
          title={authCopy.registerTitle}
          subtitle={authCopy.registerSubtitle}
        />
      </View>
      <SocialSignIn
        buttons={social}
        disabled={!online || busy}
        complete={complete}
        onNotice={setNotice}
      />
      <FormBanner
        notice={
          notice ??
          (online ? null : { tone: "warning", message: authCopy.offlineAction })
        }
      />
      {field(
        "name",
        "Name",
        {
          textContentType: "name",
          autoComplete: "name",
          autoCapitalize: "words",
        },
        "email",
      )}
      {field(
        "email",
        "Email",
        {
          placeholder: "you@example.com",
          keyboardType: "email-address",
          textContentType: "emailAddress",
          autoComplete: "email",
          autoCapitalize: "none",
        },
        "password",
      )}
      {field(
        "password",
        "Password",
        {
          secure: true,
          helper: "At least 8 characters.",
          textContentType: "newPassword",
          autoComplete: "new-password",
          autoCapitalize: "none",
          passwordRules: "minlength: 8;",
        },
        "confirmPassword",
      )}
      {field("confirmPassword", "Confirm password", {
        secure: true,
        textContentType: "newPassword",
        autoComplete: "new-password",
        autoCapitalize: "none",
      })}
      <TurnstileSlot
        gate={turnstile}
        onError={() =>
          setNotice({ tone: "danger", message: authCopy.turnstileFailed })
        }
      />
      <View className="gap-1">
        <Text variant="footnote" tone="secondary" className="text-center">
          {authCopy.agree}
        </Text>
        <View className="flex-row flex-wrap items-center justify-center">
          <Button
            label="Terms"
            variant="plain"
            size="small"
            className="self-center"
            onPress={() => router.push("/terms" as Href)}
          />
          <Button
            label="Privacy Policy"
            variant="plain"
            size="small"
            className="self-center"
            onPress={() => router.push("/privacy" as Href)}
          />
        </View>
      </View>
      <Button
        label={
          countdown.active
            ? authCopy.tryAgainIn(formatClock(countdown.remainingMs))
            : "Create account"
        }
        size="large"
        fullWidth
        loading={busy}
        disabled={!online || countdown.active || turnstile.unavailable}
        onPress={() => void onSubmit()}
        testID="register-submit"
      />
      <InlineLink
        prompt={authCopy.haveAccount}
        label="Log in"
        onPress={goToLogin}
      />
    </KeyboardScreen>
  );
}
