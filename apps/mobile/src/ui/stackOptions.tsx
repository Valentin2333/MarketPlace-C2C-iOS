import { Platform } from "react-native";
import { HeaderAction } from "./HeaderAction";
import { IconButton } from "./IconButton";

export function isDynamicRoute(name: string): boolean {
  return /\[[^\]]+\]/.test(name);
}

type HeaderLeftProps = {
  canGoBack?: boolean;
  onPress?: () => void;
};

export function HeaderBackButton({ onPress }: { onPress: () => void }) {
  return (
    <HeaderAction side="left">
      <IconButton
        icon="back"
        accessibilityLabel="Back"
        onPress={onPress}
        testID="header-back"
      />
    </HeaderAction>
  );
}

export const backButtonOptions =
  Platform.OS === "web"
    ? {
        headerLeft: ({ canGoBack, onPress }: HeaderLeftProps) =>
          canGoBack && onPress ? <HeaderBackButton onPress={onPress} /> : null,
      }
    : {};

export function tabStackScreenOptions({ route }: { route: { name: string } }) {
  return {
    headerLargeTitleEnabled: true,
    headerShadowVisible: false,
    headerTitleAlign: "center" as const,
    ...backButtonOptions,
    ...(isDynamicRoute(route.name) ? { title: "" } : {}),
  };
}
