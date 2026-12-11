import { useApiClient, useMe } from "@marketplace/api-client/query";
import { type Href, useRouter } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import {
  BLOCKED_USERS_HREF,
  moderationCopy,
  useBlockingEnabled,
} from "@/features/moderation";
import { useSession } from "@/features/session";
import { appVersion } from "@/platform/app-info";
import { haptics } from "@/platform/haptics";
import { useIsOnline } from "@/platform/network";
import {
  confirm,
  List,
  ListRow,
  ListSection,
  OfflineBanner,
  ScreenScroll,
  showToast,
  Text,
} from "@/ui";
import { AppearancePicker } from "../components/AppearancePicker";
import { HelpSection } from "../components/HelpSection";
import { SignedInGate } from "../components/SignedInGate";
import { profileCopy } from "../model/copy";
import { profileErrorView } from "../model/errors";

export const DELETE_ACCOUNT_PATH = "/settings/delete-account";

export function BlockedUsersRowSlot() {
  const router = useRouter();
  const enabled = useBlockingEnabled();
  if (!enabled) return null;
  return (
    <ListRow
      title={moderationCopy.block.title}
      icon="block"
      accessory="chevron"
      onPress={() => router.push(BLOCKED_USERS_HREF)}
      testID="blocked-users-row"
    />
  );
}

function AccountSection() {
  const router = useRouter();
  const api = useApiClient();
  const online = useIsOnline();
  const { user } = useSession();
  const me = useMe();
  const email = me.data?.email ?? user?.email ?? null;
  const [sending, setSending] = useState(false);

  const changePassword = async () => {
    if (!email) return;
    const go = await confirm({
      title: profileCopy.changePasswordTitle,
      message: profileCopy.changePasswordConfirm(email),
      confirmLabel: "Send link",
    });
    if (!go) return;
    setSending(true);
    try {
      await api.auth.requestPasswordReset({ email });
      haptics.notify("success");
      showToast({ message: profileCopy.resetSent, tone: "success" });
    } catch (error) {
      haptics.notify("error");
      showToast({ message: profileErrorView(error).message, tone: "danger" });
    } finally {
      setSending(false);
    }
  };

  return (
    <ListSection header="Account">
      <ListRow title="Email" value={email ?? "–"} icon="mail" />
      <ListRow
        title={profileCopy.changePasswordTitle}
        icon="lock"
        disabled={!online || sending || !email}
        accessibilityHint="Emails you a link to set a new password"
        onPress={() => void changePassword()}
        testID="change-password"
      />
      <BlockedUsersRowSlot />
      <ListRow
        title="Delete account"
        icon="trash"
        destructive
        accessory="chevron"
        onPress={() => router.push(DELETE_ACCOUNT_PATH as Href)}
        testID="delete-account-row"
      />
    </ListSection>
  );
}

function SettingsContent() {
  const online = useIsOnline();
  return (
    <ScreenScroll>
      {online ? null : <OfflineBanner className="mx-4 mb-2" />}
      <List>
        <View className="gap-1.5">
          <Text
            variant="footnote"
            tone="secondary"
            accessibilityRole="header"
            className="px-8 uppercase tracking-[0.3px]"
          >
            Appearance
          </Text>
          <AppearancePicker />
        </View>
        <AccountSection />
        <HelpSection header="Help & legal" />
        <ListSection header="About">
          <ListRow title="Version" value={appVersion} testID="app-version" />
        </ListSection>
      </List>
    </ScreenScroll>
  );
}

export function SettingsScreen() {
  return (
    <SignedInGate returnTo="/settings">
      <SettingsContent />
    </SignedInGate>
  );
}
