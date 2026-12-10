import type { ReactNode } from "react";
import { View } from "react-native";
import { IconButton } from "./IconButton";
import { Text } from "./Text";

export type SheetHeaderProps = {
  title?: string;
  onDismiss: () => void;
  closeLabel?: string;
  trailing?: ReactNode;
};

export function SheetHeader({
  title,
  onDismiss,
  closeLabel = "Close",
  trailing,
}: SheetHeaderProps) {
  return (
    <View className="min-h-14 flex-row items-center gap-2 px-4 pt-2">
      <View className="flex-1">
        {title ? (
          <Text variant="headline" accessibilityRole="header">
            {title}
          </Text>
        ) : null}
      </View>
      {trailing ? <View className="justify-center">{trailing}</View> : null}
      <IconButton
        icon="close"
        variant="glass"
        size={32}
        color="labelSecondary"
        accessibilityLabel={closeLabel}
        onPress={onDismiss}
      />
    </View>
  );
}
