import { render, screen } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { isGalleryEnabled } from "./enabled";
import { GalleryScreen } from "./GalleryScreen";

jest.mock("@/platform/haptics", () => ({
  haptics: { selection: jest.fn(), impact: jest.fn(), notify: jest.fn() },
}));

describe("gallery gate", () => {
  it("is on only for local, demo and staging", () => {
    expect(isGalleryEnabled("local")).toBe(true);
    expect(isGalleryEnabled("demo")).toBe(true);
    expect(isGalleryEnabled("staging")).toBe(true);
    expect(isGalleryEnabled(undefined)).toBe(true);
    expect(isGalleryEnabled("production")).toBe(false);
    expect(isGalleryEnabled("preview")).toBe(false);
  });
});

describe("GalleryScreen", () => {
  it("renders every section without crashing", async () => {
    await render(
      <SafeAreaProvider
        initialMetrics={{
          frame: { x: 0, y: 0, width: 390, height: 844 },
          insets: { top: 47, left: 0, right: 0, bottom: 34 },
        }}
      >
        <GalleryScreen onOpenSheet={jest.fn()} />
      </SafeAreaProvider>,
    );
    for (const section of [
      "Typography",
      "Colors",
      "Buttons",
      "Fields",
      "Lists",
      "Cards",
      "Feedback",
      "States",
    ]) {
      expect(screen.getByText(section)).toBeOnTheScreen();
    }
    expect(screen.getByRole("tab", { name: "Both" })).toBeOnTheScreen();
  });
});
