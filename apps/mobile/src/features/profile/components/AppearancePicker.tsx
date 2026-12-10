import type { Appearance } from "@/theme";
import { type Segment, SegmentedControl } from "@/ui";
import { useAppearance } from "../hooks/useAppearance";

const segments: readonly Segment<Appearance>[] = [
  { value: "system", label: "System" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
];

export function AppearancePicker() {
  const [appearance, setAppearance] = useAppearance();
  return (
    <SegmentedControl
      segments={segments}
      value={appearance}
      onChange={setAppearance}
      accessibilityLabel="Appearance"
      className="mx-4"
    />
  );
}
