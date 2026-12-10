import { useState } from "react";
import { View } from "react-native";
import { openUrl } from "@/platform/linking";
import { Button, MessageScreen, showToast } from "@/ui";
import { signOut } from "../model/runtime";

export const SUPPORT_EMAIL = "support@marketplace.bg";

export function SuspendedScreen() {
  const [busy, setBusy] = useState(false);

  async function contactSupport() {
    const opened = await openUrl(`mailto:${SUPPORT_EMAIL}`);
    if (!opened) showToast({ message: `Email us at ${SUPPORT_EMAIL}.` });
  }

  async function logOut() {
    setBusy(true);
    try {
      await signOut();
    } finally {
      setBusy(false);
    }
  }

  return (
    <MessageScreen
      title="Your account is suspended."
      body="A moderator has banned this account, so you can't access MarketPlace right now."
      action={
        <View className="w-full max-w-sm gap-3 pt-3">
          <Button
            label="Contact support"
            variant="tinted"
            fullWidth
            onPress={contactSupport}
          />
          <Button label="Log out" fullWidth loading={busy} onPress={logOut} />
        </View>
      }
    />
  );
}
