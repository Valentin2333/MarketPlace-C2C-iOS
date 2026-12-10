import type { ReactNode } from "react";

export type SheetDetents = readonly number[] | "fitToContents";

export type SheetOptionsInput = {
  detents?: SheetDetents;
  grabber?: boolean;
  cornerRadius?: number;
};

export type SheetScreenOptions = {
  presentation: "formSheet" | "transparentModal";
  headerShown: boolean;
  animation?: "fade" | "default";
  sheetAllowedDetents?: number[] | "fitToContents";
  sheetGrabberVisible?: boolean;
  sheetCornerRadius?: number;
  contentStyle?: { backgroundColor: string };
};

export type SheetScreenProps = {
  children: ReactNode;
  title?: string;
  onDismiss: () => void;
  closeLabel?: string;
  trailing?: ReactNode;
  scroll?: boolean;
};
