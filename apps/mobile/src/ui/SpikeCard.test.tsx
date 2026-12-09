import { act, render, screen } from "@testing-library/react-native";
import { DeviceEventEmitter } from "react-native";
import { colors } from "@/theme";
import { SpikeCard } from "./SpikeCard";

async function emitSystemAppearance(colorScheme: "light" | "dark") {
  await act(async () => {
    DeviceEventEmitter.emit("appearanceChanged", { colorScheme });
  });
}

async function renderCard() {
  await render(<SpikeCard title="Title" body="Body" />);
  return {
    card: screen.getByTestId("spike-card"),
    title: screen.getByTestId("spike-card-title"),
    body: screen.getByTestId("spike-card-body"),
  };
}

describe("SpikeCard", () => {
  afterEach(() => emitSystemAppearance("light"));

  it("resolves className utilities to light token values", async () => {
    const { card, title, body } = await renderCard();

    expect(card).toHaveStyle({
      backgroundColor: colors.light.surfaceSolid,
      borderRadius: 20,
      borderWidth: 1,
      padding: 16,
      gap: 8,
    });
    expect(title).toHaveStyle({
      color: colors.light.primary,
      fontSize: 20,
      fontWeight: 600,
    });
    expect(body).toHaveStyle({ color: colors.light.textMuted, fontSize: 16 });
  });

  it("switches to dark token values when the system appearance changes", async () => {
    const { card, title, body } = await renderCard();

    await emitSystemAppearance("dark");

    expect(card).toHaveStyle({ backgroundColor: colors.dark.surfaceSolid });
    expect(title).toHaveStyle({ color: colors.dark.primary });
    expect(body).toHaveStyle({ color: colors.dark.textMuted });
  });

  it("returns to light token values when the system appearance goes back", async () => {
    const { card } = await renderCard();

    await emitSystemAppearance("dark");
    await emitSystemAppearance("light");

    expect(card).toHaveStyle({ backgroundColor: colors.light.surfaceSolid });
  });
});
