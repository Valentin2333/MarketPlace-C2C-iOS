import { fireEvent, render, screen } from "@testing-library/react-native";
import { haptics } from "@/platform/haptics";
import { colors } from "@/theme";
import { Button } from "./Button";
import { IconButton } from "./IconButton";
import { expectMinTarget } from "./testing";

jest.mock("@/platform/haptics", () => ({
  haptics: { selection: jest.fn(), impact: jest.fn(), notify: jest.fn() },
}));

describe("Button", () => {
  beforeEach(() => jest.clearAllMocks());

  it("exposes a labelled button that fires onPress with a haptic", async () => {
    const onPress = jest.fn();
    await render(<Button label="Message seller" onPress={onPress} />);
    const button = screen.getByRole("button", { name: "Message seller" });
    await fireEvent.press(button);
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(haptics.impact).toHaveBeenCalledWith("light");
  });

  it("uses the tint fill for the filled variant", async () => {
    await render(<Button label="Publish" />);
    expect(screen.getByRole("button", { name: "Publish" })).toHaveStyle({
      backgroundColor: colors.light.tint,
    });
  });

  it("lets a caller centre it instead of aligning it to the start", async () => {
    await render(<Button label="Log in" className="self-center" />);
    expect(screen.getByRole("button", { name: "Log in" })).toHaveStyle({
      alignSelf: "center",
    });
  });

  it("uses the danger fill for the destructive variant", async () => {
    await render(<Button label="Delete" variant="destructive" />);
    expect(screen.getByRole("button", { name: "Delete" })).toHaveStyle({
      backgroundColor: colors.light.danger,
    });
  });

  it("is busy and disabled while loading", async () => {
    const onPress = jest.fn();
    await render(<Button label="Publishing…" loading onPress={onPress} />);
    const button = screen.getByRole("button", { name: "Publishing…" });
    expect(button).toBeBusy();
    expect(button).toBeDisabled();
    expect(
      screen.getByTestId("button-spinner", { includeHiddenElements: true }),
    ).toBeOnTheScreen();
    expect(screen.queryByTestId("button-spinner")).toBeNull();
    await fireEvent.press(button);
    expect(onPress).not.toHaveBeenCalled();
  });

  it("reaches a 44 pt target for medium and small sizes", async () => {
    await render(
      <>
        <Button label="Medium" />
        <Button label="Small" size="small" />
      </>,
    );
    expectMinTarget(screen.getByRole("button", { name: "Medium" }), "height");
    expectMinTarget(screen.getByRole("button", { name: "Small" }), "height");
  });
});

describe("IconButton", () => {
  it("requires a label, reports selection and keeps a 44 pt target", async () => {
    await render(
      <IconButton
        icon="heart.fill"
        accessibilityLabel="Remove from favorites"
        selected
        size={32}
      />,
    );
    const button = screen.getByRole("button", {
      name: "Remove from favorites",
    });
    expect(button).toBeSelected();
    expectMinTarget(button);
  });
});
