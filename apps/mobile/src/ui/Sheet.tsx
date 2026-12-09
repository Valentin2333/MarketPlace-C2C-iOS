import { ScrollView, View } from "react-native";
import { radii } from "@/theme";
import type {
  SheetOptionsInput,
  SheetScreenOptions,
  SheetScreenProps,
} from "./Sheet.types";
import { SheetHeader } from "./SheetHeader";

export type {
  SheetDetents,
  SheetOptionsInput,
  SheetScreenOptions,
  SheetScreenProps,
} from "./Sheet.types";

export function sheetOptions({
  detents = [0.5, 1],
  grabber = true,
  cornerRadius = radii["2xl"],
}: SheetOptionsInput = {}): SheetScreenOptions {
  return {
    presentation: "formSheet",
    headerShown: false,
    sheetAllowedDetents: detents === "fitToContents" ? detents : [...detents],
    sheetGrabberVisible: grabber,
    sheetCornerRadius: cornerRadius,
  };
}

export function SheetScreen({
  children,
  title,
  onDismiss,
  closeLabel,
  trailing,
  scroll = true,
}: SheetScreenProps) {
  return (
    <View className="flex-1 bg-elevated" accessibilityViewIsModal>
      <SheetHeader
        title={title}
        onDismiss={onDismiss}
        closeLabel={closeLabel}
        trailing={trailing}
      />
      {scroll ? (
        <ScrollView
          className="flex-1"
          contentContainerClassName="gap-4 p-4 pb-10"
          keyboardShouldPersistTaps="handled"
        >
          {children}
        </ScrollView>
      ) : (
        <View className="flex-1 p-4">{children}</View>
      )}
    </View>
  );
}
