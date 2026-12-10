import { Stack, useRouter } from "expo-router";
import { Button, HeaderAction } from "@/ui";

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
      screenOptions={{
        headerShadowVisible: false,
        headerRight: () => <DoneButton />,
      }}
    >
      <Stack.Screen name="faq" options={{ title: "Help & FAQ" }} />
      <Stack.Screen name="terms" options={{ title: "Terms" }} />
      <Stack.Screen name="privacy" options={{ title: "Privacy" }} />
      <Stack.Screen
        name="prohibited-items"
        options={{ title: "What you can't sell" }}
      />
    </Stack>
  );
}
