import type { ReactNode } from "react";
import { View } from "react-native";
import { cx } from "./cx";

export type HeaderActionProps = {
  children: ReactNode;
  side: "left" | "right";
  edge?: "text" | "control";
};

const insetClass = {
  left: { text: "web:pl-1", control: "web:pl-4" },
  right: { text: "web:pr-1", control: "web:pr-4" },
} as const;

export function HeaderAction({
  children,
  side,
  edge = "text",
}: HeaderActionProps) {
  return (
    <View className={cx("justify-center", insetClass[side][edge])}>
      {children}
    </View>
  );
}
