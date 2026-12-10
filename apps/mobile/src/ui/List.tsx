import { Children, Fragment, isValidElement, type ReactNode } from "react";
import { Platform, Switch, View } from "react-native";
import { haptics } from "@/platform/haptics";
import { type ColorToken, useColorTokens } from "@/theme";
import { cx } from "./cx";
import { Icon } from "./Icon";
import type { IconName } from "./icons";
import { PressableScale } from "./PressableScale";
import { Text } from "./Text";

export type ListProps = {
  children: ReactNode;
  className?: string;
};

export function List({ children, className }: ListProps) {
  return <View className={cx("gap-7 py-4", className)}>{children}</View>;
}

export type SectionHeaderProps = { title: string; className?: string };

export function SectionHeader({ title, className }: SectionHeaderProps) {
  return (
    <Text
      variant="footnote"
      tone="secondary"
      accessibilityRole="header"
      className={cx("px-4 pb-1.5 uppercase", className)}
    >
      {title}
    </Text>
  );
}

export type SectionFooterProps = { text: string; className?: string };

export function SectionFooter({ text, className }: SectionFooterProps) {
  return (
    <Text
      variant="footnote"
      tone="secondary"
      className={cx("px-4 pt-1.5", className)}
    >
      {text}
    </Text>
  );
}

export type ListSectionProps = {
  header?: string;
  footer?: string;
  children: ReactNode;
  className?: string;
};

export function ListSection({
  header,
  footer,
  children,
  className,
}: ListSectionProps) {
  const rows = Children.toArray(children).filter(isValidElement);
  return (
    <View className={cx("mx-4", className)}>
      {header ? <SectionHeader title={header} /> : null}
      <View className="overflow-hidden rounded-lg bg-surface">
        {rows.map((row, index) => (
          <Fragment key={row.key ?? index}>
            {index > 0 ? (
              <View
                className="ml-4 h-px bg-separator"
                importantForAccessibility="no"
              />
            ) : null}
            {row}
          </Fragment>
        ))}
      </View>
      {footer ? <SectionFooter text={footer} /> : null}
    </View>
  );
}

export type ListRowAccessory = "chevron" | "check" | "none";

export type ListRowProps = {
  title: string;
  subtitle?: string;
  value?: string;
  icon?: IconName;
  iconColor?: ColorToken;
  accessory?: ListRowAccessory;
  trailing?: ReactNode;
  destructive?: boolean;
  disabled?: boolean;
  selected?: boolean;
  onPress?: () => void;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  testID?: string;
};

function RowBody({
  title,
  subtitle,
  value,
  icon,
  iconColor,
  accessory,
  trailing,
  destructive,
}: ListRowProps) {
  return (
    <>
      {icon ? (
        <Icon
          name={icon}
          size={20}
          color={destructive ? "danger" : (iconColor ?? "tint")}
        />
      ) : null}
      <View className="flex-1 gap-0.5 py-2.5">
        <Text tone={destructive ? "danger" : "primary"}>{title}</Text>
        {subtitle ? (
          <Text variant="subheadline" tone="secondary">
            {subtitle}
          </Text>
        ) : null}
      </View>
      {value ? (
        <Text tone="secondary" numberOfLines={1} className="max-w-[50%]">
          {value}
        </Text>
      ) : null}
      {trailing}
      {accessory === "chevron" ? (
        <Icon name="chevron.right" size={14} color="labelTertiary" />
      ) : null}
      {accessory === "check" ? (
        <Icon name="check" size={16} color="tint" />
      ) : null}
    </>
  );
}

const rowClass = "min-h-11 flex-row items-center gap-3 px-4";

export function ListRow(props: ListRowProps) {
  const {
    title,
    subtitle,
    value,
    onPress,
    disabled,
    selected,
    accessibilityLabel,
    accessibilityHint,
    testID,
  } = props;
  const accessory = props.accessory ?? (onPress ? "chevron" : "none");
  const label =
    accessibilityLabel ?? [title, subtitle, value].filter(Boolean).join(", ");

  if (!onPress) {
    return (
      <View
        testID={testID}
        accessible
        accessibilityLabel={label}
        className={rowClass}
      >
        <RowBody {...props} accessory={accessory} />
      </View>
    );
  }
  return (
    <PressableScale
      testID={testID}
      scaleTo={1}
      haptic="none"
      disabled={disabled}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{
        disabled: Boolean(disabled),
        ...(selected === undefined ? {} : { selected }),
      }}
      className={cx(rowClass, "active:bg-fill", disabled && "opacity-50")}
    >
      <RowBody {...props} accessory={accessory} />
    </PressableScale>
  );
}

export type ToggleRowProps = {
  title: string;
  subtitle?: string;
  icon?: IconName;
  value: boolean;
  onValueChange: (value: boolean) => void;
  disabled?: boolean;
  testID?: string;
};

export function ToggleRow({
  title,
  subtitle,
  icon,
  value,
  onValueChange,
  disabled = false,
  testID,
}: ToggleRowProps) {
  const tokens = useColorTokens();
  const toggle = () => {
    if (disabled) return;
    haptics.selection();
    onValueChange(!value);
  };
  return (
    <PressableScale
      testID={testID}
      scaleTo={1}
      onPress={toggle}
      disabled={disabled}
      accessibilityRole="switch"
      accessibilityLabel={subtitle ? `${title}, ${subtitle}` : title}
      accessibilityState={{ checked: value, disabled }}
      className={cx(rowClass, disabled && "opacity-50")}
    >
      <RowBody title={title} subtitle={subtitle} icon={icon} />
      <View
        aria-hidden
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        {Platform.OS === "web" ? (
          <View
            className={cx(
              "h-[31px] w-[51px] justify-center rounded-full p-0.5 transition-colors",
              value
                ? "items-end bg-tint"
                : "items-start border border-border bg-fill",
            )}
          >
            <View
              className={cx(
                "size-[25px] rounded-full shadow-sm",
                value ? "bg-on-tint" : "bg-label-secondary",
              )}
            />
          </View>
        ) : (
          <Switch
            value={value}
            onValueChange={() => toggle()}
            disabled={disabled}
            trackColor={{ true: tokens.tint, false: tokens.fill }}
            ios_backgroundColor={tokens.fill}
            accessible={false}
            focusable={false}
          />
        )}
      </View>
    </PressableScale>
  );
}
