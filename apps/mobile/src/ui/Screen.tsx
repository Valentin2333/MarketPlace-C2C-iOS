import { type ComponentRef, type ReactNode, type Ref, useContext } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  type ScrollViewProps,
} from "react-native";
import { SafeAreaInsetsContext } from "react-native-safe-area-context";
import { WEB_TAB_BAR_HEIGHT } from "@/theme";
import { cx } from "./cx";
import { PullToRefresh } from "./PullToRefresh";
import { useWebTabBarHidden } from "./webTabBarVisibility";

const WEB_TAB_BAR_MIN_BOTTOM = 12;
const NATIVE_CLEARANCE = 24;
const WEB_CLEARANCE_GAP = 24;

export function useWebTabBarTop(): number {
  const insets = useContext(SafeAreaInsetsContext);
  const hidden = useWebTabBarHidden();
  const bottomInset = insets?.bottom ?? 0;
  if (hidden) return bottomInset;
  return WEB_TAB_BAR_HEIGHT + Math.max(WEB_TAB_BAR_MIN_BOTTOM, bottomInset);
}

export function useBottomBarClearance(): number {
  const tabBarTop = useWebTabBarTop();
  return Platform.OS === "web"
    ? tabBarTop + WEB_CLEARANCE_GAP
    : NATIVE_CLEARANCE;
}

export type ScreenScrollProps = Omit<ScrollViewProps, "refreshControl"> & {
  children: ReactNode;
  onRefresh?: () => unknown;
  padded?: boolean;
  className?: string;
  contentContainerClassName?: string;
  ref?: Ref<ComponentRef<typeof ScrollView>>;
};

export function ScreenScroll({
  children,
  onRefresh,
  padded = false,
  className,
  contentContainerClassName,
  contentContainerStyle,
  ...props
}: ScreenScrollProps) {
  const bottomBarClearance = useBottomBarClearance();
  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      automaticallyAdjustsScrollIndicatorInsets
      keyboardDismissMode="interactive"
      keyboardShouldPersistTaps="handled"
      {...props}
      refreshControl={
        onRefresh ? <PullToRefresh onRefresh={onRefresh} /> : undefined
      }
      className={cx("flex-1 bg-bg", className)}
      contentContainerClassName={cx(padded && "p-4", contentContainerClassName)}
      contentContainerStyle={[
        { paddingBottom: bottomBarClearance },
        contentContainerStyle,
      ]}
    >
      {children}
    </ScrollView>
  );
}

export type KeyboardScreenProps = ScreenScrollProps & {
  keyboardVerticalOffset?: number;
};

export function KeyboardScreen({
  keyboardVerticalOffset = 0,
  ...props
}: KeyboardScreenProps) {
  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      keyboardVerticalOffset={keyboardVerticalOffset}
      className="flex-1 bg-bg"
    >
      <ScreenScroll {...props} />
    </KeyboardAvoidingView>
  );
}
