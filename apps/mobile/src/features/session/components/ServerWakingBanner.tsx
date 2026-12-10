import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useServerWaking } from "@/data";
import { Banner } from "@/ui";

export const SERVER_WAKING_MESSAGE =
  "Starting the server, this can take up to a minute…";

export function ServerWakingBanner() {
  const waking = useServerWaking();
  const insets = useSafeAreaInsets();
  if (!waking) return null;
  return (
    <View
      pointerEvents="box-none"
      className="absolute right-4 left-4"
      style={{ top: insets.top + 8 }}
    >
      <Banner
        testID="server-waking-banner"
        tone="info"
        icon="clock"
        message={SERVER_WAKING_MESSAGE}
      />
    </View>
  );
}
