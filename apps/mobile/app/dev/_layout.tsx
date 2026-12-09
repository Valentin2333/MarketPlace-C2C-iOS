import { Redirect, Stack } from "expo-router";
import { galleryEnabled, sheetOptions } from "@/ui";

export default function DevLayout() {
  if (!galleryEnabled) return <Redirect href="/" />;
  return (
    <Stack screenOptions={{ headerLargeTitleEnabled: true }}>
      <Stack.Screen name="gallery" options={{ title: "Gallery" }} />
      <Stack.Screen name="sheet" options={sheetOptions()} />
    </Stack>
  );
}
