import { NativeTabs } from "expo-router/native-tabs";
import { FavoritesRuntime } from "@/features/favorites";
import { useInboxBadgeCount } from "@/features/messages";
import { useColorTokens } from "@/theme";
import { formatCount } from "@/ui";

export default function TabsLayout() {
  const tokens = useColorTokens();
  const inboxBadge = useInboxBadgeCount();
  return (
    <FavoritesRuntime>
      <NativeTabs minimizeBehavior="onScrollDown" tintColor={tokens.tint}>
        <NativeTabs.Trigger name="(browse)">
          <NativeTabs.Trigger.Label>Browse</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon
            sf={{
              default: "square.grid.2x2",
              selected: "square.grid.2x2.fill",
            }}
          />
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="(favorites)">
          <NativeTabs.Trigger.Label>Favorites</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon
            sf={{ default: "heart", selected: "heart.fill" }}
          />
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="(sell)">
          <NativeTabs.Trigger.Label>Sell</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon
            sf={{ default: "tag", selected: "tag.fill" }}
          />
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="(inbox)">
          <NativeTabs.Trigger.Label>Inbox</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Badge hidden={inboxBadge === 0}>
            {formatCount(inboxBadge)}
          </NativeTabs.Trigger.Badge>
          <NativeTabs.Trigger.Icon
            sf={{
              default: "bubble.left.and.bubble.right",
              selected: "bubble.left.and.bubble.right.fill",
            }}
          />
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="(profile)">
          <NativeTabs.Trigger.Label>Profile</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon
            sf={{
              default: "person.crop.circle",
              selected: "person.crop.circle.fill",
            }}
          />
        </NativeTabs.Trigger>
      </NativeTabs>
    </FavoritesRuntime>
  );
}
