import type { ReactNode } from "react";
import { View } from "react-native";
import {
  describeUnknownError,
  type ErrorDescriber,
  ErrorDescriberContext,
} from "../errorKinds";
import { DialogHost } from "./DialogHost";
import { ToastHost } from "./ToastHost";

export type UIProviderProps = {
  children: ReactNode;
  describeError?: ErrorDescriber;
};

export function UIProvider({
  children,
  describeError = describeUnknownError,
}: UIProviderProps) {
  return (
    <ErrorDescriberContext value={describeError}>
      <View className="flex-1">
        {children}
        <ToastHost />
        <DialogHost />
      </View>
    </ErrorDescriberContext>
  );
}
