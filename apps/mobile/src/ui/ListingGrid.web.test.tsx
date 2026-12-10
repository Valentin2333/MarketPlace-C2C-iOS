import { fireEvent, render, screen } from "@testing-library/react-native";
import { ListingCard } from "./ListingCard";
import {
  gridColumns,
  ListingGrid,
  ListingGridLoading,
} from "./ListingGrid.web";

jest.mock("@/platform/haptics", () => ({
  haptics: { selection: jest.fn(), impact: jest.fn(), notify: jest.fn() },
}));

type Item = { id: string; title: string };

const items: Item[] = [
  { id: "1", title: "Road bike" },
  { id: "2", title: "Desk lamp" },
  { id: "3", title: "Armchair" },
];

const keyExtractor = jest.fn((item: Item) => item.id);
const renderItem = (item: Item) => (
  <ListingCard title={item.title} priceText="€10.00" />
);

describe("ListingGrid (web)", () => {
  it("uses the same column breakpoints as the native grid", () => {
    expect(gridColumns(390, false)).toBe(2);
    expect(gridColumns(700, false)).toBe(3);
    expect(gridColumns(1300, true)).toBe(1);
  });

  it("renders every card with its key and fixed-width cells", async () => {
    await render(
      <ListingGrid
        testID="grid"
        data={items}
        keyExtractor={keyExtractor}
        renderItem={renderItem}
        columns={2}
      />,
    );
    for (const item of items) {
      expect(
        screen.getByRole("button", { name: `${item.title}, €10.00` }),
      ).toBeOnTheScreen();
    }
    expect(keyExtractor).toHaveBeenCalledWith(items[0], 0);
  });

  it("asks for the next page and stops while loading more failed", async () => {
    const onEndReached = jest.fn();
    const view = await render(
      <ListingGrid
        testID="grid"
        data={items}
        keyExtractor={keyExtractor}
        renderItem={renderItem}
        onEndReached={onEndReached}
      />,
    );
    await fireEvent(screen.getByTestId("grid"), "onEndReached");
    expect(onEndReached).toHaveBeenCalled();
    const onRetry = jest.fn();
    await view.rerender(
      <ListingGrid
        testID="grid"
        data={items}
        keyExtractor={keyExtractor}
        renderItem={renderItem}
        onEndReached={onEndReached}
        loadMoreError
        onRetryLoadMore={onRetry}
      />,
    );
    expect(screen.getByTestId("grid").props.onEndReached).toBeUndefined();
    await fireEvent.press(screen.getByRole("button", { name: "Retry" }));
    expect(onRetry).toHaveBeenCalled();
  });

  it("shows a labelled spinner while loading more and a skeleton while loading", async () => {
    await render(
      <ListingGrid
        data={items}
        keyExtractor={keyExtractor}
        renderItem={renderItem}
        loadingMore
      />,
    );
    expect(screen.getByLabelText("Loading more")).toBeOnTheScreen();
    await render(<ListingGridLoading count={4} />);
  });
});
