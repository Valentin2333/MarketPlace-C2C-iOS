import { type ComponentRef, type Ref, useState } from "react";
import { TextInput, type TextInputProps, View } from "react-native";
import { useColorTokens } from "@/theme";
import { cx } from "./cx";
import { Icon } from "./Icon";
import { IconButton } from "./IconButton";
import type { IconName } from "./icons";
import { Text } from "./Text";

export type TextFieldProps = Omit<
  TextInputProps,
  "secureTextEntry" | "editable" | "value" | "onChangeText" | "onChange"
> & {
  label: string;
  value?: string;
  onChangeText?: (text: string) => void;
  error?: string;
  helper?: string;
  secure?: boolean;
  clearable?: boolean;
  disabled?: boolean;
  icon?: IconName;
  name?: string;
  ref?: Ref<ComponentRef<typeof TextInput>>;
  showPasswordLabel?: string;
  hidePasswordLabel?: string;
  clearLabel?: string;
};

export function TextField({
  label,
  value,
  onChangeText,
  error,
  helper,
  secure = false,
  clearable = false,
  disabled = false,
  icon,
  name,
  ref,
  onFocus,
  onBlur,
  className,
  showPasswordLabel = "Show password",
  hidePasswordLabel = "Hide password",
  clearLabel = "Clear text",
  ...inputProps
}: TextFieldProps & { className?: string }) {
  const tokens = useColorTokens();
  const [focused, setFocused] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const invalid = Boolean(error);
  const showClear = clearable && !secure && Boolean(value) && !disabled;
  const description = error ?? helper;
  const multiline = Boolean(inputProps.multiline);

  return (
    <View className={cx("gap-1.5", className)}>
      <Text
        variant="subheadline"
        tone="secondary"
        weight="medium"
        accessible={false}
        importantForAccessibility="no"
      >
        {label}
      </Text>
      <View
        className={cx(
          "min-h-12 flex-row gap-2 rounded-md",
          multiline ? "items-start" : "items-center",
          disabled ? "bg-fill" : "bg-surface",
          invalid
            ? "border-2 border-danger px-[13px]"
            : focused
              ? "border-2 border-tint px-[13px]"
              : "border border-border px-3.5",
          disabled && "opacity-50",
        )}
      >
        {icon ? (
          <View className={multiline ? "pt-3.5" : undefined}>
            <Icon name={icon} size={18} color="labelSecondary" />
          </View>
        ) : null}
        <TextInput
          ref={ref}
          testID={name ? `field-${name}` : inputProps.testID}
          {...inputProps}
          value={value}
          onChangeText={onChangeText}
          editable={!disabled}
          secureTextEntry={secure && !revealed}
          accessibilityLabel={label}
          accessibilityHint={description}
          accessibilityState={{ disabled }}
          placeholderTextColor={tokens.labelSecondary}
          selectionColor={tokens.tint}
          onFocus={(event) => {
            setFocused(true);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            onBlur?.(event);
          }}
          className={cx(
            "flex-1 text-body text-label",
            multiline ? "min-h-[120px] py-3" : "min-h-12 py-3",
          )}
        />
        {showClear ? (
          <IconButton
            icon="close.circle"
            size={28}
            color="labelTertiary"
            haptic="none"
            accessibilityLabel={clearLabel}
            onPress={() => onChangeText?.("")}
          />
        ) : null}
        {secure ? (
          <IconButton
            icon={revealed ? "eye.slash" : "eye"}
            size={28}
            color="labelSecondary"
            haptic="selection"
            accessibilityLabel={
              revealed ? hidePasswordLabel : showPasswordLabel
            }
            onPress={() => setRevealed((current) => !current)}
          />
        ) : null}
      </View>
      {description ? (
        <View className="flex-row items-start gap-1.5">
          {invalid ? (
            <View className="pt-0.5">
              <Icon name="error" size={14} color="danger" />
            </View>
          ) : null}
          <Text
            variant="footnote"
            tone={invalid ? "danger" : "secondary"}
            accessibilityLiveRegion={invalid ? "polite" : "none"}
            className="shrink"
          >
            {description}
          </Text>
        </View>
      ) : null}
    </View>
  );
}
