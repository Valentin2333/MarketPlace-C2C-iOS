import { useDeleteAccount } from "@marketplace/api-client/query";
import { type Href, useRouter } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { DEFAULT_RETURN_TO, useAuthActions } from "@/features/session";
import { haptics } from "@/platform/haptics";
import { useIsOnline } from "@/platform/network/useIsOnline";
import {
  Banner,
  Button,
  Icon,
  KeyboardScreen,
  OfflineBanner,
  showToast,
  Text,
  TextField,
} from "@/ui";
import { SignedInGate } from "../components/SignedInGate";
import { profileCopy, SUPPORT_EMAIL } from "../model/copy";
import { profileErrorView } from "../model/errors";

export function deleteConfirmed(value: string): boolean {
  return value.trim() === profileCopy.deleteConfirmWord;
}

function DeleteAccountForm() {
  const router = useRouter();
  const online = useIsOnline();
  const { signOut } = useAuthActions();
  const remove = useDeleteAccount();
  const [typed, setTyped] = useState("");
  const [error, setError] = useState<string | null>(null);
  const ready = deleteConfirmed(typed);

  const onDelete = async () => {
    if (!ready) {
      haptics.notify("error");
      setError(profileCopy.deleteConfirmLabel);
      return;
    }
    setError(null);
    try {
      await remove.mutateAsync();
    } catch (failure) {
      haptics.notify("error");
      const view = profileErrorView(failure, profileCopy.deleteFailed);
      setError(view.offline ? view.message : profileCopy.deleteFailed);
      return;
    }
    await signOut().catch(() => undefined);
    haptics.notify("success");
    showToast({ message: profileCopy.accountDeleted, tone: "neutral" });
    router.replace(DEFAULT_RETURN_TO as Href);
  };

  return (
    <KeyboardScreen contentContainerClassName="gap-5 px-4 py-6">
      {online ? null : <OfflineBanner message={profileCopy.offlineAction} />}
      <View className="items-center gap-3">
        <Icon name="warning" size={40} color="danger" />
        <Text variant="title2" weight="bold" accessibilityRole="header">
          Delete your account?
        </Text>
      </View>
      <Text>{profileCopy.deleteExplainer}</Text>
      <Text tone="secondary">{profileCopy.deleteAppleNote}</Text>
      {error ? (
        <Banner tone="danger" message={error} testID="form-banner" />
      ) : null}
      <TextField
        label={profileCopy.deleteConfirmLabel}
        value={typed}
        onChangeText={setTyped}
        autoCapitalize="characters"
        autoCorrect={false}
        autoComplete="off"
        returnKeyType="done"
        onSubmitEditing={() => void onDelete()}
        testID="delete-confirm"
      />
      <Button
        label="Delete account"
        variant="destructive"
        size="large"
        fullWidth
        loading={remove.isPending}
        disabled={!online || !ready || remove.isPending}
        onPress={() => void onDelete()}
        testID="delete-submit"
      />
      <Text variant="footnote" tone="secondary" className="text-center">
        {`Questions? Email ${SUPPORT_EMAIL}.`}
      </Text>
    </KeyboardScreen>
  );
}

export function DeleteAccountScreen() {
  return (
    <SignedInGate returnTo="/settings/delete-account">
      <DeleteAccountForm />
    </SignedInGate>
  );
}
