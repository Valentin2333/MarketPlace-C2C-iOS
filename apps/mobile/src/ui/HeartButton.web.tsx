import { Pressable } from "react-native";
import { cx, focusRing, webHitArea } from "./cx";
import { type HeartButtonProps, heartClass } from "./HeartButton.types";
import { Icon } from "./Icon";

export type { HeartButtonProps } from "./HeartButton.types";

export function HeartButton({
  favorited,
  onToggle,
  addLabel = "Add to favorites",
  removeLabel = "Remove from favorites",
  disabled = false,
  variant = "glass",
}: HeartButtonProps) {
  const pressedState = { "aria-pressed": favorited } as object;
  return (
    <Pressable
      {...pressedState}
      disabled={disabled}
      onPress={() => onToggle(!favorited)}
      accessibilityRole="button"
      accessibilityLabel={favorited ? removeLabel : addLabel}
      accessibilityState={{ selected: favorited, disabled }}
      className={cx(
        heartClass.base,
        variant === "glass" && heartClass.glass,
        webHitArea,
        focusRing,
        "cursor-pointer transition-transform duration-150 active:scale-90 motion-reduce:transition-none motion-reduce:active:scale-100 motion-reduce:active:opacity-70",
      )}
    >
      <Icon
        name={favorited ? "heart.fill" : "heart"}
        size={18}
        color={favorited ? "danger" : "label"}
      />
    </Pressable>
  );
}
