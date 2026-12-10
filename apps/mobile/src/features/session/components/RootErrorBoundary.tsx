import { type ErrorBoundaryProps, SplashScreen } from "expo-router";
import { useEffect } from "react";
import { View } from "react-native";
import { captureError } from "@/platform/monitoring";
import { ErrorState } from "@/ui";

export function RootErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  useEffect(() => {
    void SplashScreen.hideAsync().catch(() => undefined);
    captureError(error, { boundary: "root" });
  }, [error]);

  return (
    <View className="flex-1 items-center justify-center bg-bg p-6">
      <ErrorState
        kind="unknown"
        title="Something went wrong"
        message="MarketPlace hit an unexpected problem. Try again."
        onRetry={() => void retry()}
      />
    </View>
  );
}
