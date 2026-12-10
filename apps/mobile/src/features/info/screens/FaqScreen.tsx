import { type Href, useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { haptics } from "@/platform/haptics";
import { openUrl } from "@/platform/linking";
import { Button, Icon, ScreenScroll, Text } from "@/ui";
import { faqs, SUPPORT_EMAIL } from "../model/content";

export function FaqScreen() {
  const router = useRouter();
  const [open, setOpen] = useState<number | null>(null);

  const toggle = (index: number) => {
    haptics.selection();
    setOpen((current) => (current === index ? null : index));
  };

  return (
    <ScreenScroll contentContainerClassName="gap-6 px-5 py-6" testID="info-faq">
      <View className="gap-2">
        <Text variant="largeTitle" weight="bold" accessibilityRole="header">
          Help & FAQ
        </Text>
        <Text tone="secondary">
          Everything you need to know about buying and selling on MarketPlace.
        </Text>
      </View>
      <View className="overflow-hidden rounded-lg bg-surface">
        {faqs.map((faq, index) => {
          const expanded = open === index;
          return (
            <View
              key={faq.question}
              className={index > 0 ? "border-t border-separator" : undefined}
            >
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded }}
                onPress={() => toggle(index)}
                className="min-h-11 flex-row items-center gap-3 px-4 py-3"
              >
                <Text weight="semibold" className="flex-1">
                  {faq.question}
                </Text>
                <Icon
                  name={expanded ? "minus" : "plus"}
                  size={18}
                  color="labelSecondary"
                />
              </Pressable>
              {expanded ? (
                <Text tone="secondary" className="px-4 pb-4" selectable>
                  {faq.answer}
                </Text>
              ) : null}
            </View>
          );
        })}
      </View>
      <View className="gap-2">
        <Text variant="headline" accessibilityRole="header">
          Still need help?
        </Text>
        <Button
          label="Contact support"
          variant="tinted"
          icon="mail"
          fullWidth
          accessibilityLabel={`Contact support at ${SUPPORT_EMAIL}`}
          onPress={() => void openUrl(`mailto:${SUPPORT_EMAIL}`)}
        />
        <Button
          label="What you can't sell"
          variant="plain"
          onPress={() => router.push("/prohibited-items" as Href)}
        />
      </View>
    </ScreenScroll>
  );
}
