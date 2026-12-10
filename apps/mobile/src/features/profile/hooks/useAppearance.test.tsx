import { render, waitFor } from "@testing-library/react-native";
import { keyValueStorage } from "@/platform/storage";
import { APPEARANCE_KEY, appearanceStore } from "../model/appearance";
import { AppearanceSync } from "./useAppearance";

describe("AppearanceSync", () => {
  it("reports ready only after the stored appearance is applied", async () => {
    await keyValueStorage.setItem(APPEARANCE_KEY, "dark");
    const seen: string[] = [];
    const onReady = jest.fn(() => {
      seen.push(appearanceStore.get());
    });
    await render(<AppearanceSync onReady={onReady} />);
    await waitFor(() => expect(onReady).toHaveBeenCalledTimes(1));
    expect(seen).toEqual(["dark"]);
  });
});
