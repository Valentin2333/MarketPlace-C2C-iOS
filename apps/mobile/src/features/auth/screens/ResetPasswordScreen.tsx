import { zodResolver } from "@hookform/resolvers/zod";
import { useApiClient } from "@marketplace/api-client/query";
import {
  type ResetPasswordFormValues,
  resetPasswordFormSchema,
} from "@marketplace/shared";
import { type Href, useRouter } from "expo-router";
import type { ComponentRef } from "react";
import { useRef, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import type { TextInput } from "react-native";
import { useAuthActions, useSession } from "@/features/session";
import { haptics } from "@/platform/haptics";
import { useIsOnline } from "@/platform/network";
import { Button, EmptyState, KeyboardScreen, showToast, TextField } from "@/ui";
import { AuthHeader } from "../components/AuthHeader";
import { FormBanner, type FormNotice } from "../components/FormBanner";
import { authCopy } from "../model/copy";
import { authErrorView } from "../model/errors";
import { fieldMessage } from "../model/forms";

export type ResetPasswordScreenProps = {
  token: string | null;
};

const INVALID_TOKEN = "Invalid or expired reset token";

export function ResetPasswordScreen({ token }: ResetPasswordScreenProps) {
  const router = useRouter();
  const api = useApiClient();
  const online = useIsOnline();
  const { status } = useSession();
  const { signOut } = useAuthActions();
  const [invalid, setInvalid] = useState(token === null);
  const [notice, setNotice] = useState<FormNotice | null>(null);
  const confirmRef = useRef<ComponentRef<typeof TextInput>>(null);

  const { control, handleSubmit, formState, setError } =
    useForm<ResetPasswordFormValues>({
      resolver: zodResolver(resetPasswordFormSchema),
      defaultValues: { password: "", confirmPassword: "" },
    });

  const onSubmit = handleSubmit(
    async (values) => {
      if (!token) return;
      setNotice(null);
      try {
        await api.auth.confirmPasswordReset({
          token,
          password: values.password,
        });
        if (status === "signedIn" || status === "banned") await signOut();
        haptics.notify("success");
        showToast({ message: authCopy.resetDone, tone: "success" });
        router.replace("/login" as Href);
      } catch (error) {
        haptics.notify("error");
        const view = authErrorView(error);
        if (view.status === 400 && view.message === INVALID_TOKEN) {
          setInvalid(true);
        } else if (view.status === 400) {
          setError("password", { message: view.message });
        } else {
          setNotice({ tone: "danger", message: view.message });
        }
      }
    },
    () => haptics.notify("error"),
  );

  if (invalid) {
    return (
      <EmptyState
        icon="lock"
        iconColor="warning"
        title="Link expired"
        body={authCopy.resetInvalid}
        action={{
          label: authCopy.requestNewLink,
          onPress: () => router.replace("/forgot-password" as Href),
        }}
        testID="reset-invalid"
        className="bg-bg"
      />
    );
  }

  return (
    <KeyboardScreen
      padded
      contentContainerClassName="w-full max-w-[440px] gap-5 self-center"
    >
      <AuthHeader title={authCopy.resetTitle} />
      <FormBanner
        notice={
          notice ??
          (online ? null : { tone: "warning", message: authCopy.offlineAction })
        }
      />
      <Controller
        control={control}
        name="password"
        render={({ field, fieldState }) => (
          <TextField
            label="New password"
            name={field.name}
            ref={field.ref}
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={fieldMessage(fieldState.error?.message)}
            helper="At least 8 characters."
            secure
            textContentType="newPassword"
            autoComplete="new-password"
            passwordRules="minlength: 8;"
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="next"
            submitBehavior="submit"
            onSubmitEditing={() => confirmRef.current?.focus()}
          />
        )}
      />
      <Controller
        control={control}
        name="confirmPassword"
        render={({ field, fieldState }) => (
          <TextField
            label="Confirm password"
            name={field.name}
            ref={(node) => {
              field.ref(node);
              confirmRef.current = node;
            }}
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={fieldMessage(fieldState.error?.message)}
            secure
            textContentType="newPassword"
            autoComplete="new-password"
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="done"
            onSubmitEditing={() => void onSubmit()}
          />
        )}
      />
      <Button
        label={authCopy.savePassword}
        size="large"
        fullWidth
        loading={formState.isSubmitting}
        disabled={!online}
        onPress={() => void onSubmit()}
        testID="reset-submit"
      />
    </KeyboardScreen>
  );
}
