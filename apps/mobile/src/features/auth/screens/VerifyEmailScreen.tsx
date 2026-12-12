import { zodResolver } from "@hookform/resolvers/zod";
import {
  useResendVerification,
  useVerifyEmail,
} from "@marketplace/api-client/query";
import {
  type ForgotPasswordFormValues,
  forgotPasswordFormSchema,
} from "@marketplace/shared";
import { type Href, useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { ActivityIndicator, View } from "react-native";
import {
  DEFAULT_RETURN_TO,
  useAuthActions,
  useSession,
} from "@/features/session";
import { haptics } from "@/platform/haptics";
import { useIsOnline } from "@/platform/network";
import { useColorTokens } from "@/theme";
import {
  Button,
  EmptyState,
  ErrorState,
  Icon,
  KeyboardScreen,
  Text,
  TextField,
} from "@/ui";
import { FormBanner, type FormNotice } from "../components/FormBanner";
import { authCopy } from "../model/copy";
import { authErrorView } from "../model/errors";
import { fieldMessage } from "../model/forms";

export const VERIFY_DISMISS_DELAY_MS = 1500;

export type VerifyEmailScreenProps = {
  token: string | null;
};

type Phase =
  | "checking"
  | "confirmSwitch"
  | "done"
  | "invalid"
  | "offline"
  | "error";

function ResendForm() {
  const resend = useResendVerification();
  const online = useIsOnline();
  const [notice, setNotice] = useState<FormNotice | null>(null);
  const { control, handleSubmit, formState } =
    useForm<ForgotPasswordFormValues>({
      resolver: zodResolver(forgotPasswordFormSchema),
      defaultValues: { email: "" },
    });

  const onSubmit = handleSubmit(
    async (values) => {
      setNotice(null);
      try {
        await resend.mutateAsync({ email: values.email.trim() });
        haptics.notify("success");
        setNotice({ tone: "success", message: authCopy.resent });
      } catch (error) {
        haptics.notify("error");
        setNotice({ tone: "danger", message: authErrorView(error).message });
      }
    },
    () => haptics.notify("error"),
  );

  return (
    <View className="gap-4">
      <FormBanner notice={notice} />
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
        label={authCopy.sendNewLink}
        size="large"
        fullWidth
        loading={formState.isSubmitting}
        disabled={!online}
        onPress={() => void onSubmit()}
      />
    </View>
  );
}

export function VerifyEmailScreen({ token }: VerifyEmailScreenProps) {
  const router = useRouter();
  const tokens = useColorTokens();
  const verify = useVerifyEmail();
  const { signIn } = useAuthActions();
  const { status, user } = useSession();
  const [phase, setPhase] = useState<Phase>(token ? "checking" : "invalid");
  const [message, setMessage] = useState<string | null>(null);
  const started = useRef(false);

  const run = useCallback(async () => {
    if (!token) return;
    setPhase("checking");
    try {
      const session = await verify.mutateAsync({ token });
      await signIn(null, session.user);
      haptics.notify("success");
      setPhase("done");
    } catch (error) {
      haptics.notify("error");
      const view = authErrorView(error);
      if (view.kind === "network") setPhase("offline");
      else if (view.status === 400 || view.status === 404) setPhase("invalid");
      else {
        setMessage(view.message);
        setPhase("error");
      }
    }
  }, [token, verify, signIn]);

  useEffect(() => {
    if (started.current || !token || status === "restoring") return;
    started.current = true;
    if (status === "signedIn") setPhase("confirmSwitch");
    else void run();
  }, [run, status, token]);

  useEffect(() => {
    if (phase !== "done") return;
    const timer = setTimeout(
      () => router.dismissTo(DEFAULT_RETURN_TO as Href),
      VERIFY_DISMISS_DELAY_MS,
    );
    return () => clearTimeout(timer);
  }, [phase, router]);

  if (phase === "checking" || phase === "done") {
    return (
      <View
        className="flex-1 items-center justify-center gap-4 bg-bg p-6"
        accessibilityLiveRegion="polite"
      >
        <View className="h-20 w-20 items-center justify-center rounded-full bg-tint-muted">
          {phase === "done" ? (
            <Icon name="check.circle" size={40} color="success" />
          ) : (
            <ActivityIndicator color={tokens.tint} />
          )}
        </View>
        <Text variant="title3" align="center" accessibilityRole="header">
          {phase === "done" ? authCopy.verifyDone : authCopy.verifyChecking}
        </Text>
      </View>
    );
  }

  if (phase === "confirmSwitch") {
    return (
      <EmptyState
        icon="person"
        title={authCopy.verifySwitchTitle}
        body={authCopy.verifySwitchBody(user?.email ?? null)}
        action={{
          label: authCopy.verifySwitchConfirm,
          onPress: () => void run(),
        }}
        secondaryAction={{
          label: authCopy.verifySwitchCancel,
          variant: "plain",
          onPress: () => router.dismissTo(DEFAULT_RETURN_TO as Href),
        }}
        testID="verify-switch"
      />
    );
  }

  if (phase === "offline") {
    return (
      <ErrorState
        kind="offline"
        message={authCopy.offlineFull}
        onRetry={() => void run()}
        retrying={verify.isPending}
      />
    );
  }

  if (phase === "error") {
    return (
      <ErrorState
        kind="server"
        message={message ?? authCopy.genericError}
        onRetry={() => void run()}
        retrying={verify.isPending}
      />
    );
  }

  return (
    <KeyboardScreen
      padded
      contentContainerClassName="w-full max-w-[440px] gap-5 self-center"
    >
      <EmptyState
        icon="warning"
        iconColor="warning"
        title="Link expired"
        body={authCopy.verifyInvalid}
        className="flex-none py-6"
        testID="verify-invalid"
      />
      <ResendForm />
      <Button
        label={authCopy.backToLogin}
        variant="plain"
        size="large"
        fullWidth
        onPress={() => router.replace("/login" as Href)}
      />
    </KeyboardScreen>
  );
}
