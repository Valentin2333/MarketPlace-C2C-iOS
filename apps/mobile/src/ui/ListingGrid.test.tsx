import { fireEvent, render, screen } from "@testing-library/react-native";
import { ListingCard } from "./ListingCard";
import { gridColumns, ListingGrid, ListingGridLoading } from "./ListingGrid";

jest.mock("@/platform/haptics", () => ({
  haptics: { selection: jest.fn(), impact: jest.fn(), notify: jest.fn() },
}));

type Item = { id: string; title: string };

const items: Item[] = [
  { id: "1", title: "Road bike" },
  { id: "2", title: "Desk lamp" },
];

const keyExtractor = (item: Item) => item.id;
const renderItem = (item: Item) => (
  <ListingCard title={item.title} priceText="€10.00" />
);

describe("gridColumns", () => {
  it("adds columns as the width grows and uses one at accessibility sizes", () => {
    expect(gridColumns(390, false)).toBe(2);
    expect(gridColumns(700, false)).toBe(3);
    expect(gridColumns(1000, false)).toBe(4);
    expect(gridColumns(1300, false)).toBe(5);
    expect(gridColumns(1300, true)).toBe(1);
  });
});

describe("ListingGrid", () => {
  it("renders the cards it is given", async () => {
    await render(
      <ListingGrid
        data={items}
        keyExtractor={keyExtractor}
        renderItem={renderItem}
      />,
    );
    expect(
      screen.getByRole("button", { name: "Road bike, €10.00" }),
    ).toBeOnTheScreen();
  });

  it("offers a retry when loading the next page fails", async () => {
    const onRetry = jest.fn();
    await render(
      <ListingGrid
        data={items}
        keyExtractor={keyExtractor}
        renderItem={renderItem}
        loadMoreError
        onRetryLoadMore={onRetry}
      />,
    );
    expect(screen.getByText("Couldn't load more.")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Retry" }));
    expect(onRetry).toHaveBeenCalled();
  });

  it("shows one loading skeleton for the grid", async () => {
    await render(<ListingGridLoading />);
    expect(screen.getAllByRole("progressbar")).toHaveLength(1);
  });
});
