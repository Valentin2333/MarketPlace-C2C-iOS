import { View } from "react-native";
import type { ColorToken } from "@/theme";
import { Button } from "./Button";
import { cx } from "./cx";
import { Icon } from "./Icon";
import { IconButton } from "./IconButton";
import type { IconName } from "./icons";
import { Text } from "./Text";

export type BannerTone = "info" | "success" | "warning" | "danger";

export type BannerProps = {
  message: string;
  title?: string;
  tone?: BannerTone;
  icon?: IconName;
  action?: { label: string; onPress: () => void };
  onDismiss?: () => void;
  dismissLabel?: string;
  className?: string;
  testID?: string;
};

const toneStyle: Record<
  BannerTone,
  { container: string; color: ColorToken; icon: IconName }
> = {
  info: { container: "bg-info-muted", color: "info", icon: "info" },
  success: {
    container: "bg-success-muted",
    color: "success",
    icon: "check.circle",
  },
  warning: { container: "bg-warning-muted", color: "warning", icon: "warning" },
  danger: { container: "bg-danger-muted", color: "danger", icon: "error" },
};

export function Banner({
  message,
  title,
  tone = "info",
  icon,
  action,
  onDismiss,
  dismissLabel = "Dismiss",
  className,
  testID,
}: BannerProps) {
  const style = toneStyle[tone];
  return (
    <View
      testID={testID}
      accessible={!action && !onDismiss}
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      className={cx(
        "flex-row items-start gap-3 rounded-lg px-4 py-3",
        style.container,
        className,
      )}
    >
      <View className="pt-0.5">
        <Icon name={icon ?? style.icon} size={18} color={style.color} />
      </View>
      <View className="flex-1 gap-1">
        {title ? <Text variant="headline">{title}</Text> : null}
        <Text variant="subheadline">{message}</Text>
        {action ? (
          <Button
            label={action.label}
            variant="plain"
            size="small"
            className="-ml-3"
            onPress={action.onPress}
          />
        ) : null}
      </View>
      {onDismiss ? (
        <IconButton
          icon="close"
          size={28}
          color="labelSecondary"
          accessibilityLabel={dismissLabel}
          onPress={onDismiss}
        />
      ) : null}
    </View>
  );
}

export type OfflineBannerProps = {
  message?: string;
  className?: string;
};

export function OfflineBanner({
  message = "You're offline. Showing what was loaded before.",
  className,
}: OfflineBannerProps) {
  return (
    <Banner
      testID="offline-banner"
      tone="warning"
      icon="offline"
      message={message}
      className={cx("mx-4 my-2", className)}
    />
  );
}
