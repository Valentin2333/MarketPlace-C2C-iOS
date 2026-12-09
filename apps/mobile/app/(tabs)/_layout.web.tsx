import type { Href } from "expo-router";
import { TabList, TabSlot, Tabs, TabTrigger } from "expo-router/ui";
import type { ReactNode } from "react";
import { View } from "react-native";
import { TabBarButton, type TabBarButtonProps } from "@/ui";

type WebTab = {
  name: string;
  href: Href;
  label: string;
  icon: TabBarButtonProps["icon"];
};

const tabs: readonly WebTab[] = [
  {
    name: "browse",
    href: "/listings",
    label: "Browse",
    icon: { web: "grid_view" },
  },
  {
    name: "favorites",
    href: "/favorites",
    label: "Favorites",
    icon: { web: "favorite" },
  },
  { name: "sell", href: "/sell", label: "Sell", icon: { web: "sell" } },
  { name: "inbox", href: "/messages", label: "Inbox", icon: { web: "forum" } },
  {
    name: "profile",
    href: "/profile",
    label: "Profile",
    icon: { web: "account_circle" },
  },
];

function TabBar({ children }: { children?: ReactNode }) {
  return (
    <View
      role="tablist"
      className="absolute inset-x-0 bottom-0 flex-row border-border border-t bg-surface-solid pb-[env(safe-area-inset-bottom)] supports-[backdrop-filter]:bg-surface-solid/75 supports-[backdrop-filter]:backdrop-blur-xl"
    >
      {children}
    </View>
  );
}

export default function TabsWebLayout() {
  return (
    <Tabs className="w-full max-w-[480px] flex-1 self-center bg-bg">
      <TabSlot />
      <TabList asChild>
        <TabBar>
          {tabs.map((tab) => (
            <TabTrigger key={tab.name} name={tab.name} href={tab.href} asChild>
              <TabBarButton label={tab.label} icon={tab.icon} />
            </TabTrigger>
          ))}
        </TabBar>
      </TabList>
    </Tabs>
  );
}
