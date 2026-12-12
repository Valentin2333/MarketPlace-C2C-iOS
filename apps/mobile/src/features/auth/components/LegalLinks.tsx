import { type Href, useRouter } from "expo-router";
import { View } from "react-native";
import { Button, Text } from "@/ui";

const policyLinks: readonly { label: string; href: Href }[] = [
  { label: "Terms", href: "/terms" as Href },
  { label: "Privacy Policy", href: "/privacy" as Href },
];

const helpLink = { label: "Help", href: "/faq" as Href };

export type LegalLinksProps = {
  includeHelp?: boolean;
};

export function LegalLinks({ includeHelp = true }: LegalLinksProps) {
  const router = useRouter();
  const links = includeHelp ? [...policyLinks, helpLink] : policyLinks;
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
