import { useEffect } from "react";
import { View } from "react-native";
import { analytics } from "@/platform/analytics";
import { appUpdater } from "@/platform/linking";
import { Button, MessageScreen, showToast } from "@/ui";

export function UpdateRequiredScreen() {
  const reload = appUpdater.method === "reload";

  useEffect(() => {
    analytics.track("force_update_shown");
  }, []);

  async function update() {
    const opened = await appUpdater.run();
    if (!opened) {
      showToast({ message: "The App Store link isn't available yet." });
    }
  }

  return (
    <MessageScreen
      title="Update required"
      body="Please update MarketPlace to keep using it. This version is no longer supported."
      action={
        <View className="w-full max-w-sm pt-3">
          <Button
            label={reload ? "Reload" : "Update"}
            fullWidth
            onPress={update}
          />
        </View>
      }
    />
  );
}
