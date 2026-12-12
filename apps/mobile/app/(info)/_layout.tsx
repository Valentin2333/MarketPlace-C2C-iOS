import { Stack, useRouter } from "expo-router";
import { Button, backButtonOptions, HeaderAction } from "@/ui";

function DoneButton() {
  const router = useRouter();
  return (
    <HeaderAction side="right">
      <Button
        label="Done"
        variant="plain"
        onPress={() =>
          router.canGoBack() ? router.back() : router.replace("/listings")
        }
        testID="info-done"
      />
    </HeaderAction>
  );
}

export default function InfoLayout() {
  return (
    <Stack
      screenOptions={({ navigation, route }) => {
        const first = navigation.getState()?.routes[0]?.key === route.key;
        return {
          headerShadowVisible: false,
          headerTitleAlign: "center",
          headerLargeTitleEnabled: true,
          ...(first
            ? {
                headerBackVisible: false,
                headerLeft: () => null,
                headerRight: () => <DoneButton />,
              }
            : backButtonOptions),
        };
      }}
    >
      <Stack.Screen name="faq" options={{ title: "Help & FAQ" }} />
      <Stack.Screen name="terms" options={{ title: "Terms & Conditions" }} />
      <Stack.Screen name="privacy" options={{ title: "Privacy Policy" }} />
      <Stack.Screen
        name="prohibited-items"
        options={{ title: "What you can't sell" }}
      />
    </Stack>
  );
}
