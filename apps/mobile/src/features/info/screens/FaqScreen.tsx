import { type Href, useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { haptics } from "@/platform/haptics";
import {
  Button,
  continuousCorners,
  cx,
  focusRingInset,
  Icon,
  ScreenScroll,
  SectionHeader,
  Text,
} from "@/ui";
import { faqs } from "../model/content";

export function FaqScreen() {
  const router = useRouter();
  const [open, setOpen] = useState<number | null>(null);

  const toggle = (index: number) => {
    haptics.selection();
    setOpen((current) => (current === index ? null : index));
  };

  return (
    <ScreenScroll
      contentContainerClassName="w-full max-w-[640px] gap-6 self-center px-4 py-6"
      testID="info-faq"
    >
      <Text tone="secondary" className="leading-6">
        Everything you need to know about buying and selling on MarketPlace.
      </Text>
      <View
        className="overflow-hidden rounded-lg bg-surface"
        style={continuousCorners}
      >
        {faqs.map((faq, index) => {
          const expanded = open === index;
          return (
            <View key={faq.question}>
              {index > 0 ? (
                <View
                  className="ml-4 h-px bg-separator"
                  importantForAccessibility="no"
                />
              ) : null}
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded }}
                onPress={() => toggle(index)}
                className={cx(
                  "min-h-11 flex-row items-center gap-3 px-4 py-3 hover:bg-fill active:bg-fill",
                  focusRingInset,
                )}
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
                <Text
                  tone="secondary"
                  className="px-4 pb-4 leading-6"
                  selectable
                >
                  {faq.answer}
                </Text>
              ) : null}
            </View>
          );
        })}
      </View>
      <View>
        <SectionHeader title="Selling rules" />
        <Button
          label="What you can't sell"
          variant="tinted"
          icon="block"
          fullWidth
          onPress={() => router.push("/prohibited-items" as Href)}
        />
      </View>
    </ScreenScroll>
  );
}
