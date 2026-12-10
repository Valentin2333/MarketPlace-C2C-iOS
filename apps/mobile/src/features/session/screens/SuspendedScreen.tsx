import { useState } from "react";
import { View } from "react-native";
import { Button, MessageScreen } from "@/ui";
import { signOut } from "../model/runtime";

export function SuspendedScreen() {
  const [busy, setBusy] = useState(false);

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
          <Button label="Log out" fullWidth loading={busy} onPress={logOut} />
        </View>
      }
    />
  );
}
