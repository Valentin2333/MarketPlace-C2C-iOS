import { type Href, useRouter } from "expo-router";
import { View } from "react-native";
import { Button, Text } from "@/ui";

const links: readonly { label: string; href: Href }[] = [
  { label: "Terms", href: "/terms" as Href },
  { label: "Privacy", href: "/privacy" as Href },
  { label: "Help", href: "/faq" as Href },
];

export function LegalLinks() {
  const router = useRouter();
  return (
    <View className="flex-row flex-wrap items-center justify-center">
      {links.map((link, index) => (
        <View key={link.label} className="flex-row items-center">
          {index > 0 ? (
            <Text tone="tertiary" importantForAccessibility="no">
              ·
            </Text>
          ) : null}
          <Button
            label={link.label}
            variant="plain"
            size="small"
            className="self-center"
            onPress={() => router.push(link.href)}
          />
        </View>
      ))}
    </View>
  );
}
