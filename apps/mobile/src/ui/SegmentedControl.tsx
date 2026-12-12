import { Pressable, View } from "react-native";
import { haptics } from "@/platform/haptics";
import { cx, focusRingInset } from "./cx";
import { Text } from "./Text";

export type Segment<T extends string> = {
  value: T;
  label: string;
  accessibilityLabel?: string;
};

export type SegmentedControlProps<T extends string> = {
  segments: readonly Segment<T>[];
  value: T;
  onChange: (value: T) => void;
  accessibilityLabel?: string;
  className?: string;
};

export function SegmentedControl<T extends string>({
  segments,
  value,
  onChange,
  accessibilityLabel,
  className,
}: SegmentedControlProps<T>) {
  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel={accessibilityLabel}
      className={cx(
        "flex-row rounded-full bg-fill p-0.5 dark:bg-surface",
        className,
      )}
    >
      {segments.map((segment) => {
        const selected = segment.value === value;
        return (
          <Pressable
            key={segment.value}
            accessibilityRole="tab"
            accessibilityLabel={segment.accessibilityLabel ?? segment.label}
            accessibilityState={{ selected }}
            aria-selected={selected}
            onPress={() => {
              if (selected) return;
              haptics.selection();
              onChange(segment.value);
            }}
            className={cx(
              "min-h-11 flex-1 items-center justify-center rounded-full border px-2 transition-colors duration-150 motion-reduce:transition-none",
              selected
                ? "border-transparent bg-elevated shadow-sm dark:border-separator dark:bg-fill"
                : "border-transparent hover:bg-separator active:bg-separator",
              focusRingInset,
            )}
          >
            <Text
              variant="subheadline"
              weight={selected ? "semibold" : "medium"}
              tone={selected ? "primary" : "secondary"}
              align="center"
            >
              {segment.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
