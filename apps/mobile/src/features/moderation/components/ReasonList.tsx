import type { ReasonOption } from "@marketplace/shared";
import { Fragment } from "react";
import { View } from "react-native";
import { cx, Icon, PressableScale, Text } from "@/ui";

export type ReasonListProps = {
  options: readonly ReasonOption<string>[];
  value: string | null;
  onChange: (value: string) => void;
  label: string;
  disabled?: boolean;
};

export function ReasonList({
  options,
  value,
  onChange,
  label,
  disabled = false,
}: ReasonListProps) {
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      className="overflow-hidden rounded-lg bg-surface"
    >
      {options.map((option, index) => {
        const selected = option.value === value;
        return (
          <Fragment key={option.value}>
            {index > 0 ? (
              <View
                className="ml-4 h-px bg-separator"
                importantForAccessibility="no"
              />
            ) : null}
            <PressableScale
              scaleTo={1}
              haptic="selection"
              disabled={disabled}
              onPress={() => onChange(option.value)}
              accessibilityRole="radio"
              accessibilityLabel={option.defaultLabel}
              accessibilityState={{ checked: selected, disabled }}
              testID={`reason-${option.value}`}
              className={cx(
                "min-h-11 flex-row items-center gap-3 px-4 active:bg-fill",
                disabled && "opacity-50",
              )}
            >
              <Text className="flex-1 py-2.5">{option.defaultLabel}</Text>
              {selected ? <Icon name="check" size={16} color="tint" /> : null}
            </PressableScale>
          </Fragment>
        );
      })}
    </View>
  );
}
