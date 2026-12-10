import { Stack, useRouter } from "expo-router";
import { IconButton } from "@/ui";

function CloseButton({ onClose }: { onClose: () => void }) {
  return (
    <IconButton
      icon="close"
      accessibilityLabel="Close"
      color="labelSecondary"
      onPress={onClose}
    />
  );
}

export default function AuthLayout() {
  const router = useRouter();
  return (
    <Stack
      screenOptions={({ navigation, route }) => ({
        headerShadowVisible: false,
        headerBackButtonDisplayMode: "minimal",
        headerLeft:
          navigation.getState()?.routes[0]?.key === route.key
            ? () => (
                <CloseButton
                  onClose={() => {
                    const parent = navigation.getParent();
                    if (parent?.canGoBack()) parent.goBack();
                    else router.replace("/listings");
                  }}
                />
              )
            : undefined,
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
