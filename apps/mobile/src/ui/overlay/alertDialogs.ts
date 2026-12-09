import { Alert } from "react-native";
import { haptics } from "@/platform/haptics";
import {
  type ActionMenuOptions,
  type ConfirmOptions,
  DEFAULT_CANCEL_LABEL,
  DEFAULT_CONFIRM_LABEL,
} from "./store";

export function confirm({
  title,
  message,
  confirmLabel = DEFAULT_CONFIRM_LABEL,
  cancelLabel = DEFAULT_CANCEL_LABEL,
  destructive = false,
}: ConfirmOptions): Promise<boolean> {
  if (destructive) haptics.notify("warning");
  return new Promise((resolve) => {
    Alert.alert(
      title,
      message,
      [
        { text: cancelLabel, style: "cancel", onPress: () => resolve(false) },
        {
          text: confirmLabel,
          style: destructive ? "destructive" : "default",
          onPress: () => resolve(true),
        },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    );
  });
}

export function showActionMenu({
  title,
  message,
  actions,
  cancelLabel = DEFAULT_CANCEL_LABEL,
}: ActionMenuOptions): void {
  const enabled = actions.filter((action) => !action.disabled);
  if (enabled.length === 0) return;
  Alert.alert(title ?? "", message, [
    ...enabled.map((action) => ({
      text: action.label,
      style: action.destructive
        ? ("destructive" as const)
        : ("default" as const),
      onPress: action.onPress,
    })),
    { text: cancelLabel, style: "cancel" as const },
  ]);
}
