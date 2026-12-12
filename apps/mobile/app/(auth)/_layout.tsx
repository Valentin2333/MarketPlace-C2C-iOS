import { Stack, useRouter } from "expo-router";
import { backButtonOptions, HeaderAction, IconButton } from "@/ui";

function CloseButton({ onClose }: { onClose: () => void }) {
  return (
    <HeaderAction side="left">
      <IconButton icon="close" accessibilityLabel="Close" onPress={onClose} />
    </HeaderAction>
  );
}

export default function AuthLayout() {
  const router = useRouter();
  return (
    <Stack
      screenOptions={({ navigation, route }) => ({
        headerShadowVisible: false,
        headerTitleAlign: "center",
        headerBackButtonDisplayMode: "minimal",
        ...(navigation.getState()?.routes[0]?.key === route.key
          ? {
              headerLeft: () => (
                <CloseButton
                  onClose={() => {
                    const parent = navigation.getParent();
                    if (parent?.canGoBack()) parent.goBack();
                    else router.replace("/listings");
                  }}
                />
              ),
            }
          : backButtonOptions),
      })}
    >
      <Stack.Screen name="login" options={{ title: "" }} />
      <Stack.Screen name="register" options={{ title: "" }} />
      <Stack.Screen name="check-email" options={{ title: "" }} />
      <Stack.Screen name="forgot-password" options={{ title: "" }} />
      <Stack.Screen name="reset-password" options={{ title: "" }} />
      <Stack.Screen name="verify-email" options={{ title: "" }} />
    </Stack>
  );
}
