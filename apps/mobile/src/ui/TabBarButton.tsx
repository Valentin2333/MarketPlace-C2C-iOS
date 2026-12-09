import { SymbolView } from "expo-symbols";
import type { ComponentProps } from "react";
import { Pressable, type PressableProps, Text } from "react-native";
import { useColorTokens } from "@/theme";

export type TabBarButtonProps = Omit<PressableProps, "children"> & {
  label: string;
  icon: ComponentProps<typeof SymbolView>["name"];
  isFocused?: boolean;
};

export function TabBarButton({
  label,
  icon,
  isFocused = false,
  ...pressableProps
}: TabBarButtonProps) {
  const tokens = useColorTokens();
  return (
    <Pressable
      {...pressableProps}
      role="tab"
      aria-selected={isFocused}
      aria-label={label}
      className="flex-1 items-center gap-0.5 py-1.5 active:opacity-70"
    >
      <SymbolView
        name={icon}
        size={24}
        tintColor={isFocused ? tokens.primary : tokens.textMuted}
      />
      <Text
        className={
          isFocused
            ? "font-semibold text-primary text-xs"
            : "text-text-muted text-xs"
        }
      >
        {label}
      </Text>
    </Pressable>
  );
}
