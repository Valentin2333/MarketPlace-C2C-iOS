import { Pressable } from "react-native";
import { cx, webHitArea } from "./cx";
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
        "outline-none transition-transform duration-150 focus-visible:ring-2 focus-visible:ring-tint active:scale-90 motion-reduce:transition-none motion-reduce:active:scale-100",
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
