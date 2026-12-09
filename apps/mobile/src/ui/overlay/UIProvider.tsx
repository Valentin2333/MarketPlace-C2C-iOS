import type { ReactNode } from "react";
import { View } from "react-native";
import { DialogHost } from "./DialogHost";
import { ToastHost } from "./ToastHost";

export type UIProviderProps = { children: ReactNode };

export function UIProvider({ children }: UIProviderProps) {
  return (
    <View className="flex-1">
      {children}
      <ToastHost />
      <DialogHost />
    </View>
  );
}
