import type { ComponentRef, ReactNode, Ref } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  type ScrollViewProps,
} from "react-native";
import { WEB_TAB_BAR_HEIGHT } from "@/theme";
import { cx } from "./cx";
import { PullToRefresh } from "./PullToRefresh";

export const bottomBarClearance =
  Platform.OS === "web" ? WEB_TAB_BAR_HEIGHT + 24 : 24;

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
