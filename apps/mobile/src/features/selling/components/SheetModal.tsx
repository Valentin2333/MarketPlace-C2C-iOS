import type { ReactNode } from "react";
import { Modal, Platform, Pressable, View } from "react-native";
import { Button, Text } from "@/ui";
import { useReduceMotion } from "../hooks/useReduceMotion";

export type SheetModalProps = {
  visible: boolean;
  title: string;
  onClose: () => void;
  closeLabel?: string;
  children: ReactNode;
  testID?: string;
};

export function SheetModal({
  visible,
  title,
  onClose,
  closeLabel = "Cancel",
  children,
  testID,
}: SheetModalProps) {
  const reduceMotion = useReduceMotion();
  const ios = Platform.OS === "ios";
  return (
    <Modal
      visible={visible}
      onRequestClose={onClose}
      animationType={reduceMotion ? "none" : ios ? "slide" : "fade"}
      presentationStyle={ios ? "pageSheet" : undefined}
      transparent={!ios}
    >
      <View
        className={
          ios
            ? "flex-1 bg-elevated"
            : "flex-1 items-center justify-end bg-overlay min-[600px]:justify-center"
        }
      >
        {ios ? null : (
          <Pressable
            aria-label={closeLabel}
            className="absolute inset-0"
            onPress={onClose}
          />
        )}
        <View
          testID={testID}
          role="dialog"
          aria-modal
          aria-label={title}
          accessibilityViewIsModal
          className={
            ios
              ? "flex-1"
              : "max-h-[85%] w-full max-w-[480px] overflow-hidden rounded-t-2xl bg-elevated shadow-lg min-[600px]:rounded-2xl"
          }
        >
          <View className="min-h-14 flex-row items-center justify-between border-b border-separator px-2">
            <Button
              label={closeLabel}
              variant="plain"
              size="medium"
              onPress={onClose}
            />
            <Text variant="headline" accessibilityRole="header">
              {title}
            </Text>
            <View className="w-20" />
          </View>
          {children}
        </View>
      </View>
    </Modal>
  );
}
