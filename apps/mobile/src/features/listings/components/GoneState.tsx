import { useRouter } from "expo-router";
import { View } from "react-native";
import { EmptyState } from "@/ui";
import { listingsCopy } from "../model/copy";
import { routes } from "../model/routes";

export type GoneStateProps = { title: string; body: string };

export function GoneState({ title, body }: GoneStateProps) {
  const router = useRouter();
  return (
    <View className="flex-1 bg-bg" testID="gone-state">
      <EmptyState
        icon="box"
        title={title}
        body={body}
        action={{
          label: listingsCopy.browseListings,
          variant: "tinted",
          onPress: () => router.navigate(routes.browse),
        }}
      />
    </View>
  );
}
