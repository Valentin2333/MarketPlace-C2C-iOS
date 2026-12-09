import type { ReactNode } from "react";
import {
  type AccessibilityActionEvent,
  type AccessibilityActionInfo,
  Pressable,
} from "react-native";
import { haptics } from "@/platform/haptics";
import { IconButton, type IconButtonProps } from "./IconButton";
import { showActionMenu } from "./overlay/dialogs";
import type { MenuAction } from "./overlay/store";

export type { MenuAction } from "./overlay/store";

export function menuAccessibilityActions(actions: readonly MenuAction[]): {
  accessibilityActions: AccessibilityActionInfo[];
  onAccessibilityAction: (event: AccessibilityActionEvent) => void;
} {
  const enabled = actions.filter((action) => !action.disabled);
  return {
    accessibilityActions: enabled.map((action) => ({
      name: action.key,
      label: action.label,
    })),
    onAccessibilityAction: (event) => {
      enabled
        .find((action) => action.key === event.nativeEvent.actionName)
        ?.onPress();
    },
  };
}

export function contextMenuProps(
  actions: readonly MenuAction[] | undefined,
  title?: string,
): Partial<
  ReturnType<typeof menuAccessibilityActions> & {
    onLongPress: () => void;
    delayLongPress: number;
  }
> {
  if (!actions || actions.length === 0) return {};
  return {
    ...menuAccessibilityActions(actions),
    delayLongPress: 350,
    onLongPress: () => {
      haptics.impact("medium");
      showActionMenu({ title, actions });
    },
  };
}

export type ContextMenuProps = {
  actions: readonly MenuAction[];
  title?: string;
  children: ReactNode;
  disabled?: boolean;
  className?: string;
};

export function ContextMenu({
  actions,
  title,
  children,
  disabled = false,
  className,
}: ContextMenuProps) {
  const menu = disabled ? {} : contextMenuProps(actions, title);
  return (
    <Pressable accessible {...menu} disabled={disabled} className={className}>
      {children}
    </Pressable>
  );
}

export type MoreButtonProps = Omit<
  IconButtonProps,
  "icon" | "onPress" | "accessibilityLabel"
> & {
  actions: readonly MenuAction[];
  title?: string;
  accessibilityLabel?: string;
};

export function MoreButton({
  actions,
  title,
  accessibilityLabel = "More actions",
  ...props
}: MoreButtonProps) {
  return (
    <IconButton
      {...props}
      icon="more"
      accessibilityLabel={accessibilityLabel}
      onPress={() => showActionMenu({ title, actions })}
    />
  );
}
