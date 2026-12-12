import { type ComponentRef, type Ref, useState } from "react";
import { TextInput, type TextInputProps, View } from "react-native";
import { useColorTokens } from "@/theme";
import { cx } from "./cx";
import { Icon } from "./Icon";
import { IconButton } from "./IconButton";

export type SearchFieldProps = Omit<
  TextInputProps,
  "value" | "onChangeText" | "onSubmitEditing"
> & {
  value: string;
  onChangeText: (text: string) => void;
  onSubmit?: (text: string) => void;
  placeholder?: string;
  accessibilityLabel?: string;
  clearLabel?: string;
  className?: string;
  ref?: Ref<ComponentRef<typeof TextInput>>;
};

export function SearchField({
  value,
  onChangeText,
  onSubmit,
  placeholder = "Search",
  accessibilityLabel,
  clearLabel = "Clear search",
  className,
  ref,
  onFocus,
  onBlur,
  ...inputProps
}: SearchFieldProps) {
  const tokens = useColorTokens();
  const [focused, setFocused] = useState(false);
  return (
    <View
      className={cx(
        "min-h-11 flex-row items-center gap-2 rounded-full bg-fill",
        focused
          ? "border-2 border-tint px-[13px]"
          : "border border-transparent px-3.5",
        className,
      )}
    >
      <Icon name="search" size={17} color="labelSecondary" />
      <TextInput
        ref={ref}
        {...inputProps}
        value={value}
        onChangeText={onChangeText}
        onFocus={(event) => {
          setFocused(true);
          onFocus?.(event);
        }}
        onBlur={(event) => {
          setFocused(false);
          onBlur?.(event);
        }}
        onSubmitEditing={(event) => onSubmit?.(event.nativeEvent.text)}
        placeholder={placeholder}
        placeholderTextColor={tokens.labelSecondary}
        selectionColor={tokens.tint}
        returnKeyType="search"
        autoCorrect={false}
        autoCapitalize="none"
        clearButtonMode="never"
        enterKeyHint="search"
        role="searchbox"
        accessibilityLabel={accessibilityLabel ?? placeholder}
        className="min-h-10 flex-1 self-stretch py-2 text-body text-label outline-none"
      />
      {value.length > 0 ? (
        <IconButton
          icon="close.circle"
          size={28}
          color="labelTertiary"
          haptic="none"
          accessibilityLabel={clearLabel}
          onPress={() => onChangeText("")}
        />
      ) : null}
    </View>
  );
}
