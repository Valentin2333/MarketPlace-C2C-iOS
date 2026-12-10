import type { ReactNode } from "react";
import { Pressable } from "react-native";
import ReanimatedSwipeable from "react-native-gesture-handler/ReanimatedSwipeable";
import { Icon, Text } from "@/ui";
import { copy } from "../copy";

export type SwipeToDeleteProps = {
  children: ReactNode;
  disabled?: boolean;
  onDelete: () => void;
};

export function SwipeToDelete({
  children,
  disabled = false,
  onDelete,
}: SwipeToDeleteProps) {
  if (disabled) return <>{children}</>;
  return (
    <ReanimatedSwipeable
      friction={2}
      rightThreshold={40}
      overshootRight={false}
      renderRightActions={(_progress, _translation, methods) => (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={copy.deleteChat}
          onPress={() => {
            methods.close();
            onDelete();
          }}
          className="w-24 items-center justify-center gap-1 bg-danger"
        >
          <Icon name="trash" size={22} color="onDanger" />
          <Text variant="caption1" weight="semibold" tone="onDanger">
            {copy.delete}
          </Text>
        </Pressable>
      )}
    >
      {children}
    </ReanimatedSwipeable>
  );
}
