import * as ExpoHaptics from "expo-haptics";
import type {
  Haptics,
  ImpactStrength,
  NotificationKind,
} from "./haptics.types";

const impactStyles: Record<ImpactStrength, ExpoHaptics.ImpactFeedbackStyle> = {
  light: ExpoHaptics.ImpactFeedbackStyle.Light,
  medium: ExpoHaptics.ImpactFeedbackStyle.Medium,
  heavy: ExpoHaptics.ImpactFeedbackStyle.Heavy,
  soft: ExpoHaptics.ImpactFeedbackStyle.Soft,
  rigid: ExpoHaptics.ImpactFeedbackStyle.Rigid,
};

const notificationTypes: Record<
  NotificationKind,
  ExpoHaptics.NotificationFeedbackType
> = {
  success: ExpoHaptics.NotificationFeedbackType.Success,
  warning: ExpoHaptics.NotificationFeedbackType.Warning,
  error: ExpoHaptics.NotificationFeedbackType.Error,
};

function swallow(promise: Promise<void>): void {
  promise.catch(() => undefined);
}

export const haptics = {
  selection: () => swallow(ExpoHaptics.selectionAsync()),
  impact: (strength = "light") =>
    swallow(ExpoHaptics.impactAsync(impactStyles[strength])),
  notify: (kind) =>
    swallow(ExpoHaptics.notificationAsync(notificationTypes[kind])),
} satisfies Haptics;
