import { useState } from "react";
import { View } from "react-native";
import { ScopedTheme } from "uniwind";
import { type Appearance, setAppearance } from "@/theme";
import { Button } from "../Button";
import { ScreenScroll } from "../Screen";
import { SegmentedControl } from "../SegmentedControl";
import { Text } from "../Text";
import { GallerySections } from "./GallerySections";

type GalleryMode = Appearance | "both";

const modes = [
  { value: "system", label: "System" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
  { value: "both", label: "Both" },
] as const;

export type GalleryScreenProps = { onOpenSheet?: () => void };

export function GalleryScreen({ onOpenSheet }: GalleryScreenProps) {
  const [mode, setMode] = useState<GalleryMode>("system");

  const choose = (next: GalleryMode) => {
    setMode(next);
    setAppearance(next === "both" ? "system" : next);
  };

  return (
    <ScreenScroll>
      <View className="gap-2 px-4 pt-4">
        <Text tone="secondary">
          Every design-system component in each state. Development and preview
          builds only.
        </Text>
        <SegmentedControl
          accessibilityLabel="Appearance"
          segments={modes}
          value={mode}
          onChange={choose}
        />
        {onOpenSheet ? (
          <Button label="Open sheet" variant="tinted" onPress={onOpenSheet} />
        ) : null}
      </View>
      {mode === "both" ? (
        <>
          <ScopedTheme theme="light">
            <GallerySections />
          </ScopedTheme>
          <ScopedTheme theme="dark">
            <GallerySections />
          </ScopedTheme>
        </>
      ) : (
        <GallerySections />
      )}
    </ScreenScroll>
  );
}
