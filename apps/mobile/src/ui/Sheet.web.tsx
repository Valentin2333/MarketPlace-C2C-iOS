import { useEffect } from "react";
import { Pressable, ScrollView, View } from "react-native";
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

export function sheetOptions(
  _input: SheetOptionsInput = {},
): SheetScreenOptions {
  return {
    presentation: "transparentModal",
    headerShown: false,
    animation: "fade",
  };
}

export function SheetScreen({
  children,
  title,
  onDismiss,
  closeLabel = "Close",
  trailing,
  scroll = true,
}: SheetScreenProps) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onDismiss();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onDismiss]);

  return (
    <View className="flex-1 items-center justify-end bg-overlay min-[600px]:justify-center min-[600px]:p-6">
      <Pressable
        aria-hidden
        focusable={false}
        className="absolute inset-0"
        onPress={onDismiss}
      />
      <View
        role="dialog"
        aria-modal
        aria-label={title}
        className="max-h-[92%] w-full max-w-[480px] overflow-hidden rounded-t-2xl bg-elevated shadow-lg min-[600px]:max-w-[560px] min-[600px]:rounded-2xl"
      >
        <View className="items-center pt-2 min-[600px]:hidden">
          <View className="h-[5px] w-9 rounded-full bg-fill" />
        </View>
        <SheetHeader
          title={title}
          onDismiss={onDismiss}
          closeLabel={closeLabel}
          trailing={trailing}
        />
        {scroll ? (
          <ScrollView
            className="shrink"
            contentContainerClassName="gap-4 p-4 pb-[max(32px,env(safe-area-inset-bottom))]"
            keyboardShouldPersistTaps="handled"
          >
            {children}
          </ScrollView>
        ) : (
          <View className="p-4">{children}</View>
        )}
      </View>
    </View>
  );
}
