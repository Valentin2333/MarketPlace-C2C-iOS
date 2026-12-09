import { useEffect, useSyncExternalStore } from "react";
import { Platform, View } from "react-native";
import Animated, { FadeInDown, FadeOutDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { announce, useScreenReaderEnabled } from "@/platform/a11y";
import { haptics } from "@/platform/haptics";
import { type ColorToken, springs, WEB_TAB_BAR_HEIGHT } from "@/theme";
import { Button } from "../Button";
import { Icon } from "../Icon";
import type { IconName } from "../icons";
import { Text } from "../Text";
import {
  DEFAULT_TOAST_MS,
  overlayStore,
  type ToastRequest,
  type ToastTone,
} from "./store";

const NATIVE_TAB_BAR_CLEARANCE = 64;

const toneIcon: Record<
  ToastTone,
  { icon: IconName; color: ColorToken } | null
> = {
  neutral: null,
  success: { icon: "check.circle", color: "success" },
  danger: { icon: "error", color: "danger" },
  info: { icon: "info", color: "info" },
};

function ToastView({
  toast,
  screenReader,
}: {
  toast: ToastRequest;
  screenReader: boolean;
}) {
  const persistent = Boolean(toast.action) && screenReader;
  const tone = toneIcon[toast.tone ?? "neutral"];

  useEffect(() => {
    announce(
      toast.action ? `${toast.message} ${toast.action.label}` : toast.message,
    );
    if (toast.tone === "success") haptics.notify("success");
    if (toast.tone === "danger") haptics.notify("error");
  }, [toast]);

  useEffect(() => {
    if (persistent) return;
    const timer = setTimeout(
      () => overlayStore.removeToast(toast.id),
      toast.durationMs ?? DEFAULT_TOAST_MS,
    );
    return () => clearTimeout(timer);
  }, [toast, persistent]);

  return (
    <Animated.View
      entering={FadeInDown.springify()
        .damping(springs.gentle.damping)
        .stiffness(springs.gentle.stiffness)}
      exiting={FadeOutDown}
      accessibilityLiveRegion="polite"
      className="w-full max-w-[440px] flex-row items-center gap-3 rounded-2xl border border-separator bg-elevated py-2 pr-2 pl-4 shadow-lg"
    >
      {tone ? <Icon name={tone.icon} size={18} color={tone.color} /> : null}
      <Text variant="subheadline" className="flex-1 py-1.5">
        {toast.message}
      </Text>
      {toast.action ? (
        <Button
          label={toast.action.label}
          variant="plain"
          size="small"
          onPress={() => {
            overlayStore.removeToast(toast.id);
            toast.action?.onPress();
          }}
        />
      ) : null}
    </Animated.View>
  );
}

export function ToastHost() {
  const { toasts } = useSyncExternalStore(
    overlayStore.subscribe,
    overlayStore.getSnapshot,
    overlayStore.getSnapshot,
  );
  const insets = useSafeAreaInsets();
  const screenReader = useScreenReaderEnabled();
  if (toasts.length === 0) return null;
  const clearance =
    Platform.OS === "web" ? WEB_TAB_BAR_HEIGHT + 16 : NATIVE_TAB_BAR_CLEARANCE;
  return (
    <View
      pointerEvents="box-none"
      className="absolute inset-x-0 bottom-0 items-center gap-2 px-4"
      style={{ paddingBottom: insets.bottom + clearance }}
    >
      {toasts.map((toast) => (
        <ToastView key={toast.id} toast={toast} screenReader={screenReader} />
      ))}
    </View>
  );
}
