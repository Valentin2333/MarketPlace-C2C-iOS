import {
  type AccessibilityState,
  type GestureResponderEvent,
  Pressable,
} from "react-native";
import { cx, focusRing, focusRingInset } from "./cx";
import {
  type PressableScaleProps,
  triggerHaptic,
} from "./PressableScale.types";

export {
  type HapticFeedback,
  type PressableScaleProps,
  triggerHaptic,
} from "./PressableScale.types";

const selectableRoles = new Set(["tab", "option", "gridcell", "row"]);
const checkableRoles = new Set([
  "switch",
  "checkbox",
  "radio",
  "menuitemcheckbox",
]);

function ariaState(
  state: AccessibilityState | undefined,
  role: string | undefined,
) {
  if (!state) return {};
  const resolvedRole = role ?? "button";
  const selectable = selectableRoles.has(resolvedRole);
  return {
    "aria-checked": checkableRoles.has(resolvedRole)
      ? state.checked
      : undefined,
    "aria-selected": selectable ? state.selected : undefined,
    "aria-pressed":
      resolvedRole === "button" && state.selected !== undefined
        ? state.selected
        : undefined,
    "aria-disabled": state.disabled,
    "aria-busy": state.busy,
    "aria-expanded": state.expanded,
  };
}

export function PressableScale({
  haptic = "none",
  scaleTo,
  onPress,
  className,
  children,
  ...props
}: PressableScaleProps) {
  const handlePress = (event: GestureResponderEvent) => {
    triggerHaptic(haptic);
    onPress?.(event);
  };
  return (
    <Pressable
      accessibilityRole="button"
      {...props}
      {...ariaState(
        props.accessibilityState,
        props.accessibilityRole ?? props.role,
      )}
      onPress={onPress ? handlePress : undefined}
      className={cx(
        scaleTo === 1 ? focusRingInset : focusRing,
        props.disabled ? "cursor-not-allowed" : "cursor-pointer",
        scaleTo === 1
          ? "transition-colors"
          : "transition-transform duration-150 active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100 motion-reduce:active:opacity-70",
        className,
      )}
    >
      {children}
    </Pressable>
  );
}
