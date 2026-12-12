import { type ComponentRef, useLayoutEffect, useRef } from "react";
import {
  Platform,
  TextInput,
  type TextInputKeyPressEvent,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useColorTokens } from "@/theme";
import { IconButton, Text, useWebTabBarHidden, useWebTabBarTop } from "@/ui";
import { copy } from "../copy";

export type ComposerProps = {
  value: string;
  onChangeText: (text: string) => void;
  onSend: () => void;
  disabled?: boolean;
  disabledReason?: string | null;
  keyboardVisible?: boolean;
};

type WebKeyPress = TextInputKeyPressEvent["nativeEvent"] & {
  shiftKey?: boolean;
  isComposing?: boolean;
};

const MAX_LINES = 5;
const BODY_LINE_HEIGHT = 22;
const VERTICAL_PADDING = 20;
const MIN_HEIGHT = 44;
const MAX_HEIGHT = BODY_LINE_HEIGHT * MAX_LINES + VERTICAL_PADDING;
const WEB_GAP_ABOVE_TAB_BAR = 12;

function useWebAutoHeight() {
  const ref = useRef<ComponentRef<typeof TextInput>>(null);
  useLayoutEffect(() => {
    if (Platform.OS !== "web") return;
    const element = ref.current as unknown as HTMLTextAreaElement | null;
    if (!element?.style) return;
    element.style.height = "0px";
    const next = Math.min(
      MAX_HEIGHT,
      Math.max(MIN_HEIGHT, element.scrollHeight),
    );
    element.style.height = `${next}px`;
    element.style.overflowY =
      element.scrollHeight > MAX_HEIGHT ? "auto" : "hidden";
  });
  return ref;
}

export function Composer({
  value,
  onChangeText,
  onSend,
  disabled = false,
  disabledReason = null,
  keyboardVisible = false,
}: ComposerProps) {
  const tokens = useColorTokens();
  const insets = useSafeAreaInsets();
  const webTabBarTop = useWebTabBarTop();
  const webTabBarHidden = useWebTabBarHidden();
  const inputRef = useWebAutoHeight();
  const canSend = !disabled && value.trim().length > 0;
  const bottomPadding =
    Platform.OS === "web" && !webTabBarHidden
      ? webTabBarTop + WEB_GAP_ABOVE_TAB_BAR
      : keyboardVisible
        ? 8
        : Math.max(insets.bottom, 8);

  const onKeyPress =
    Platform.OS === "web"
      ? (event: TextInputKeyPressEvent) => {
          const key = event.nativeEvent as WebKeyPress;
          if (key.key !== "Enter" || key.shiftKey || key.isComposing) return;
          event.preventDefault();
          if (canSend) onSend();
        }
      : undefined;

  return (
    <View
      testID="composer"
      className="border-t border-separator bg-surface px-3 pt-2"
      style={{ paddingBottom: bottomPadding }}
    >
      {disabled && disabledReason ? (
        <Text
          variant="footnote"
          tone="secondary"
          align="center"
          className="px-2 pb-2"
        >
          {disabledReason}
        </Text>
      ) : null}
      <View className="flex-row items-end gap-2">
        <TextInput
          ref={inputRef}
          testID="composer-input"
          value={value}
          onChangeText={onChangeText}
          editable={!disabled}
          multiline
          rows={1}
          onKeyPress={onKeyPress}
          placeholder={copy.composerPlaceholder}
          placeholderTextColor={tokens.labelSecondary}
          selectionColor={tokens.tint}
          accessibilityLabel={copy.composerLabel}
          accessibilityState={{ disabled }}
          maxLength={2000}
          style={{ maxHeight: MAX_HEIGHT }}
          className="min-h-11 flex-1 rounded-[22px] border border-border bg-bg px-4 py-2.5 text-body text-label web:outline-none web:focus-visible:border-tint"
        />
        <IconButton
          testID="composer-send"
          icon="send"
          variant="filled"
          size={36}
          haptic="none"
          accessibilityLabel={copy.send}
          disabled={!canSend}
          onPress={onSend}
          className="mb-1"
        />
      </View>
    </View>
  );
}
