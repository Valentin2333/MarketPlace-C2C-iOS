import { act, render, screen } from "@testing-library/react-native";
import { DeviceEventEmitter, View } from "react-native";
import { colors } from "@/theme";
import { Text } from "./Text";

async function emitSystemAppearance(colorScheme: "light" | "dark") {
  await act(async () => {
    DeviceEventEmitter.emit("appearanceChanged", { colorScheme });
  });
}

describe("Text", () => {
  afterEach(() => emitSystemAppearance("light"));

  it("maps the variant to the iOS text style size, line height and ramp", async () => {
    await render(<Text variant="headline">Hello</Text>);
    const text = screen.getByText("Hello");
    expect(text).toHaveStyle({
      fontSize: 17,
      lineHeight: 22,
      fontWeight: 600,
      color: colors.light.label,
    });
    expect(text.props.dynamicTypeRamp).toBe("headline");
  });

  it("marks large titles as headers", async () => {
    await render(<Text variant="largeTitle">Browse</Text>);
    expect(screen.getByRole("header", { name: "Browse" })).toBeOnTheScreen();
  });

  it("applies tone colours and follows the dark appearance", async () => {
    await render(
      <Text variant="footnote" tone="secondary">
        Muted
      </Text>,
    );
    expect(screen.getByText("Muted")).toHaveStyle({
      color: colors.light.labelSecondary,
      fontSize: 13,
    });
    await emitSystemAppearance("dark");
    expect(screen.getByText("Muted")).toHaveStyle({
      color: colors.dark.labelSecondary,
    });
  });

  it("resolves spacing, radii and surface tokens through className", async () => {
    await render(
      <View testID="box" className="rounded-xl bg-surface p-4 gap-2" />,
    );
    expect(screen.getByTestId("box")).toHaveStyle({
      backgroundColor: colors.light.surface,
      borderRadius: 20,
      padding: 16,
      gap: 8,
    });
  });
});
