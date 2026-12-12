import { type Href, usePathname } from "expo-router";
import { TabList, TabSlot, Tabs, TabTrigger } from "expo-router/ui";
import { type ReactNode, useLayoutEffect } from "react";
import { View } from "react-native";
import { FavoritesRuntime } from "@/features/favorites";
import { useInboxBadgeCount } from "@/features/messages";
import {
  cx,
  GlassSurface,
  type IconName,
  setWebTabBarHidden,
  TabBarButton,
} from "@/ui";

type WebTab = {
  name: string;
  href: Href;
  label: string;
  icon: IconName;
  selectedIcon: IconName;
};

const tabs: readonly WebTab[] = [
  {
    name: "browse",
    href: "/listings",
    label: "Browse",
    icon: "browse",
    selectedIcon: "browse.fill",
  },
  {
    name: "favorites",
    href: "/favorites",
    label: "Favorites",
    icon: "heart",
    selectedIcon: "heart.fill",
  },
  {
    name: "sell",
    href: "/sell",
    label: "Sell",
    icon: "tag",
    selectedIcon: "tag.fill",
  },
  {
    name: "inbox",
    href: "/messages",
    label: "Inbox",
    icon: "chat",
    selectedIcon: "chat.fill",
  },
  {
    name: "profile",
    href: "/profile",
    label: "Profile",
    icon: "person",
    selectedIcon: "person.fill",
  },
];

const THREAD_PATH = /^\/messages\/[^/]+\/[^/]+\/?$/;

function hidesTabBar(pathname: string): boolean {
  return pathname === "/listings/filters" || THREAD_PATH.test(pathname);
}

function TabBar({
  children,
  hidden,
}: {
  children?: ReactNode;
  hidden: boolean;
}) {
  return (
    <View
      pointerEvents="box-none"
      className={cx(
        "absolute inset-x-0 bottom-0 px-3 pb-[max(12px,env(safe-area-inset-bottom))]",
        hidden && "hidden",
      )}
    >
      <GlassSurface shape="capsule" className="shadow-lg">
        <View role="tablist" className="flex-row gap-1 p-1.5">
          {children}
        </View>
      </GlassSurface>
    </View>
  );
}

export default function TabsWebLayout() {
  const inboxBadge = useInboxBadgeCount();
  const tabBarHidden = hidesTabBar(usePathname());
  useLayoutEffect(() => {
    setWebTabBarHidden(tabBarHidden);
  }, [tabBarHidden]);
  return (
    <FavoritesRuntime>
      <Tabs className="w-full max-w-[480px] flex-1 self-center bg-bg">
        <TabSlot />
        <TabList asChild>
          <TabBar hidden={tabBarHidden}>
            {tabs.map((tab) => (
              <TabTrigger
                key={tab.name}
                name={tab.name}
                href={tab.href}
                asChild
              >
                <TabBarButton
                  label={tab.label}
                  icon={tab.icon}
                  selectedIcon={tab.selectedIcon}
                  badge={tab.name === "inbox" ? inboxBadge : undefined}
                />
              </TabTrigger>
            ))}
          </TabBar>
        </TabList>
      </Tabs>
    </FavoritesRuntime>
  );
}
