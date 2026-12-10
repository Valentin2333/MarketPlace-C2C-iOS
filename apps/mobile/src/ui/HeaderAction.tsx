import type { ReactNode } from "react";
import { View } from "react-native";
import { cx } from "./cx";

export type HeaderActionProps = {
  children: ReactNode;
  side: "left" | "right";
};

export function HeaderAction({ children, side }: HeaderActionProps) {
  return (
    <View
      className={cx(
        "justify-center",
        side === "right" ? "web:pr-3" : "web:pl-1",
      )}
    >
      {children}
    </View>
  );
}
