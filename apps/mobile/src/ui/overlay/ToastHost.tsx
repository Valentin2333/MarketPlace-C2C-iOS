import { useEffect, useRef, useSyncExternalStore } from "react";
import { Animated, PanResponder, Platform, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { announce, useScreenReaderEnabled } from "@/platform/a11y";
import { haptics } from "@/platform/haptics";
import type { ColorToken } from "@/theme";
import { Button } from "../Button";
import { Icon } from "../Icon";
import { IconButton } from "../IconButton";
import type { IconName } from "../icons";
import { useWebTabBarTop } from "../Screen";
import { Text } from "../Text";
import {
  DEFAULT_TOAST_MS,
  overlayStore,
  type ToastRequest,
  type ToastTone,
} from "./store";
import { ToastFrame } from "./ToastFrame";
import { ToastLayer } from "./ToastLayer";

const NATIVE_TAB_BAR_CLEARANCE = 64;
const WEB_TAB_BAR_GAP = 12;
const DEFAULT_DISMISS_LABEL = "Dismiss";
const SWIPE_DISTANCE = 48;
const SWIPE_VELOCITY = 0.5;
const DRAG_START = 8;

function useSwipeToDismiss(onDismiss: () => void) {
  const drag = useRef(new Animated.ValueXY()).current;
  const dismissRef = useRef(onDismiss);
  dismissRef.current = onDismiss;
  const responder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, gesture) =>
        Math.abs(gesture.dx) > DRAG_START || gesture.dy > DRAG_START,
      onPanResponderMove: (_, gesture) => {
        const horizontal = Math.abs(gesture.dx) > Math.abs(gesture.dy);
        drag.setValue(
          horizontal
            ? { x: gesture.dx, y: 0 }
            : { x: 0, y: Math.max(0, gesture.dy) },
        );
      },
      onPanResponderRelease: (_, gesture) => {
        const horizontal = Math.abs(gesture.dx) > Math.abs(gesture.dy);
        const distance = horizontal ? Math.abs(gesture.dx) : gesture.dy;
        const velocity = horizontal ? Math.abs(gesture.vx) : gesture.vy;
        if (distance > SWIPE_DISTANCE || velocity > SWIPE_VELOCITY) {
          Animated.timing(drag, {
            toValue: horizontal
              ? { x: Math.sign(gesture.dx) * 500, y: 0 }
              : { x: 0, y: 200 },
            duration: 160,
            useNativeDriver: Platform.OS !== "web",
          }).start(() => dismissRef.current());
          return;
        }
        Animated.spring(drag, {
          toValue: { x: 0, y: 0 },
          useNativeDriver: Platform.OS !== "web",
        }).start();
      },
      onPanResponderTerminate: () => {
        Animated.spring(drag, {
          toValue: { x: 0, y: 0 },
          useNativeDriver: Platform.OS !== "web",
        }).start();
      },
    }),
  ).current;
  const opacity = drag.x.interpolate({
    inputRange: [-200, 0, 200],
    outputRange: [0, 1, 0],
    extrapolate: "clamp",
  });
  return {
    handlers: responder.panHandlers,
    style: {
      opacity,
      transform: [{ translateX: drag.x }, { translateY: drag.y }],
    },
  };
}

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
  const swipe = useSwipeToDismiss(() => overlayStore.removeToast(toast.id));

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
      testID="toast"
      style={[{ width: "100%", maxWidth: 440 }, swipe.style]}
      {...swipe.handlers}
    >
      <ToastFrame className="min-h-12 w-full select-none flex-row items-center gap-2 rounded-xl border border-separator bg-elevated py-2.5 pr-2 pl-4 shadow-lg">
        {tone ? <Icon name={tone.icon} size={18} color={tone.color} /> : null}
        <Text variant="subheadline" className="flex-1 py-0.5">
          {toast.message}
        </Text>
        {toast.action ? (
          <>
            <Button
              label={toast.action.label}
              variant="plain"
              size="small"
              onPress={() => {
                overlayStore.removeToast(toast.id);
                toast.action?.onPress();
              }}
            />
            {persistent ? (
              <IconButton
                icon="close"
                accessibilityLabel={toast.dismissLabel ?? DEFAULT_DISMISS_LABEL}
                size={28}
                color="labelSecondary"
                onPress={() => overlayStore.removeToast(toast.id)}
              />
            ) : null}
          </>
        ) : null}
      </ToastFrame>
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
  const webTabBarTop = useWebTabBarTop();
  const screenReader = useScreenReaderEnabled();
  if (toasts.length === 0) return null;
  const bottomOffset =
    Platform.OS === "web"
      ? webTabBarTop + WEB_TAB_BAR_GAP
      : insets.bottom + NATIVE_TAB_BAR_CLEARANCE;
  return (
    <ToastLayer>
      <View
        pointerEvents="box-none"
        className="absolute inset-x-0 bottom-0 items-center gap-2 px-4"
        style={{ paddingBottom: bottomOffset }}
      >
        {toasts.map((toast) => (
          <ToastView key={toast.id} toast={toast} screenReader={screenReader} />
        ))}
      </View>
    </ToastLayer>
  );
}
