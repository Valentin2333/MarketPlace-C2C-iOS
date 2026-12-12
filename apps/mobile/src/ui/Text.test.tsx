import { act, render, screen } from "@testing-library/react-native";
import { DeviceEventEmitter, View } from "react-native";
import { colors, radii } from "@/theme";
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

  it("sets display roles in Manrope with a normal font weight", async () => {
    await render(
      <>
        <Text variant="title1">€180.00</Text>
        <Text variant="title3">Lamp</Text>
        <Text variant="headline" family="display" weight="bold">
          €12.00
        </Text>
      </>,
    );
    expect(screen.getByText("€180.00")).toHaveStyle({
      fontFamily: "Manrope_800ExtraBold",
      fontWeight: "normal",
      fontSize: 26,
      lineHeight: 32,
      letterSpacing: -0.4,
    });
    expect(screen.getByText("Lamp")).toHaveStyle({
      fontFamily: "Manrope_700Bold",
      fontWeight: "normal",
    });
    expect(screen.getByText("€12.00")).toHaveStyle({
      fontFamily: "Manrope_800ExtraBold",
      fontWeight: "normal",
      fontSize: 17,
    });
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
      borderRadius: radii.xl,
      padding: 16,
      gap: 8,
    });
  });
});
