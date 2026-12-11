import { View } from "react-native";
import { type ColorToken, fontScaleCaps } from "@/theme";
import { Button, type ButtonVariant } from "./Button";
import { cx } from "./cx";
import { Icon } from "./Icon";
import type { IconName } from "./icons";
import { Text } from "./Text";
import { tileBackgroundClass } from "./tileTone";

export type StateAction = {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  loading?: boolean;
};

export type EmptyStateProps = {
  title: string;
  body?: string;
  icon?: IconName;
  iconColor?: ColorToken;
  action?: StateAction;
  secondaryAction?: StateAction;
  className?: string;
  testID?: string;
};

export function EmptyState({
  title,
  body,
  icon = "box",
  iconColor = "tint",
  action,
  secondaryAction,
  className,
  testID,
}: EmptyStateProps) {
  return (
    <View
      testID={testID}
      className={cx(
        "flex-1 items-center justify-center gap-3 px-8 py-12",
        className,
      )}
    >
      <View
        className={cx(
          "h-[72px] w-[72px] items-center justify-center rounded-full",
          tileBackgroundClass(iconColor),
        )}
      >
        <Icon name={icon} size={32} color={iconColor} />
      </View>
      <Text
        variant="title3"
        align="center"
        accessibilityRole="header"
        maxFontSizeMultiplier={fontScaleCaps.title}
      >
        {title}
      </Text>
      {body ? (
        <Text tone="secondary" align="center" className="max-w-[320px]">
          {body}
        </Text>
      ) : null}
      {action || secondaryAction ? (
        <View className="items-center gap-3">
          {action ? (
            <Button
              label={action.label}
              variant={action.variant ?? "filled"}
              loading={action.loading}
              onPress={action.onPress}
              className="self-center"
            />
          ) : null}
          {secondaryAction ? (
            <Button
              label={secondaryAction.label}
              variant={secondaryAction.variant ?? "plain"}
              loading={secondaryAction.loading}
              onPress={secondaryAction.onPress}
              className="self-center"
            />
          ) : null}
        </View>
      ) : null}
    </View>
  );
}
