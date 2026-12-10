export type ImpactStrength = "light" | "medium" | "heavy" | "soft" | "rigid";

export type NotificationKind = "success" | "warning" | "error";

export interface Haptics {
  selection(): void;
  impact(strength?: ImpactStrength): void;
  notify(kind: NotificationKind): void;
}
