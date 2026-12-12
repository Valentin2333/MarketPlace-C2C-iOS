import { fireEvent, render, screen } from "@testing-library/react-native";
import { colors, radii } from "@/theme";
import { Avatar, initialsOf } from "./Avatar";
import { Badge, formatCount } from "./Badge";
import { Card } from "./Card";
import { MoreButton } from "./ContextMenu";
import { GlassSurface } from "./GlassSurface";
import { HeartButton } from "./HeartButton";
import { Icon } from "./Icon";
import { ListingCard, listingCardLabel } from "./ListingCard";
import { Skeleton, SkeletonList } from "./Skeleton";
import { Text } from "./Text";
import { expectMinTarget } from "./testing";

jest.mock("@/platform/haptics", () => ({
  haptics: { selection: jest.fn(), impact: jest.fn(), notify: jest.fn() },
}));

describe("ListingCard", () => {
  it("announces title, price, city and badge as one button", async () => {
    const onPress = jest.fn();
    await render(
      <ListingCard
        title="Road bike"
        priceText="€1,200.00"
        city="Sofia"
        badgeLabel="New"
        onPress={onPress}
      />,
    );
    const card = screen.getByRole("button", {
      name: "Road bike, €1,200.00, Sofia, New",
    });
    expect(card.props.accessibilityHint).toBe("Opens the listing");
    await fireEvent.press(card);
    expect(onPress).toHaveBeenCalled();
  });

  it("renders the price text it is given", async () => {
    await render(<ListingCard title="Lamp" priceText="Price on request" />);
    expect(screen.getByText("Price on request")).toBeOnTheScreen();
  });

  it("mirrors menu actions as accessibility actions", async () => {
    const onShare = jest.fn();
    await render(
      <ListingCard
        title="Lamp"
        priceText="€10.00"
        menuActions={[{ key: "share", label: "Share", onPress: onShare }]}
      />,
    );
    const card = screen.getByRole("button", { name: /Lamp/ });
    expect(card.props.accessibilityActions).toEqual([
      { name: "share", label: "Share" },
    ]);
    await fireEvent(card, "accessibilityAction", {
      nativeEvent: { actionName: "share" },
    });
    expect(onShare).toHaveBeenCalled();
  });

  it("keeps the heart accessory outside the card button", async () => {
    await render(
      <ListingCard
        title="Lamp"
        priceText="€10.00"
        accessory={<HeartButton favorited={false} onToggle={jest.fn()} />}
      />,
    );
    expect(
      screen.getByRole("button", { name: "Add to favorites" }),
    ).toBeOnTheScreen();
  });

  it("builds the label without empty parts", () => {
    expect(listingCardLabel("Lamp", "€10.00", null)).toBe("Lamp, €10.00");
  });
});

describe("HeartButton", () => {
  it("switches its label and selected state and keeps a 44 pt target", async () => {
    const onToggle = jest.fn();
    await render(<HeartButton favorited onToggle={onToggle} />);
    const heart = screen.getByRole("button", {
      name: "Remove from favorites",
    });
    expect(heart).toBeSelected();
    expectMinTarget(heart);
    await fireEvent.press(heart);
    expect(onToggle).toHaveBeenCalledWith(false);
  });
});

describe("Avatar", () => {
  it("is an image labelled with the name and falls back to initials", async () => {
    await render(<Avatar name="Ana Petrova" />);
    expect(
      screen.getByRole("image", { name: "Ana Petrova" }),
    ).toBeOnTheScreen();
    expect(screen.getByText("AP")).toBeOnTheScreen();
  });

  it("derives initials safely", () => {
    expect(initialsOf("  ana  ")).toBe("A");
    expect(initialsOf("")).toBe("?");
  });
});

describe("Badge", () => {
  it("caps large counts and caps Dynamic Type at 1.5", async () => {
    await render(<Badge count={120} accessibilityLabel="120 unread" />);
    expect(screen.getByLabelText("120 unread")).toBeOnTheScreen();
    expect(screen.getByText("99+").props.maxFontSizeMultiplier).toBe(1.5);
    expect(formatCount(5)).toBe("5");
  });

  it("renders nothing for a zero count", async () => {
    await render(<Badge count={0} />);
    expect(screen.queryByText("0")).toBeNull();
  });
});

describe("Skeleton", () => {
  it("exposes one loading progressbar and hides the blocks", async () => {
    await render(<SkeletonList rows={2} />);
    expect(
      screen.getByRole("progressbar", { name: "Loading" }),
    ).toBeOnTheScreen();
  });

  it("uses the skeleton token", async () => {
    await render(<Skeleton testID="block" />);
    expect(
      screen.getByTestId("block", { includeHiddenElements: true }),
    ).toHaveStyle({
      backgroundColor: colors.light.skeleton,
    });
  });
});

describe("Card, Icon, GlassSurface and MoreButton", () => {
  it("renders a surface card", async () => {
    await render(
      <Card testID="card">
        <Text>Body</Text>
      </Card>,
    );
    expect(screen.getByTestId("card")).toHaveStyle({
      backgroundColor: colors.light.surface,
      borderRadius: radii.xl,
    });
  });

  it("hides decorative icons and labels meaningful ones", async () => {
    await render(
      <>
        <Icon name="heart" testID="decorative" />
        <Icon name="warning" accessibilityLabel="Warning" />
      </>,
    );
    expect(screen.getByRole("image", { name: "Warning" })).toBeOnTheScreen();
    expect(
      screen.getByTestId("decorative", { includeHiddenElements: true }).props
        .accessible,
    ).toBe(false);
  });

  it("renders a glass surface with children", async () => {
    await render(
      <GlassSurface testID="glass">
        <Text>Inside</Text>
      </GlassSurface>,
    );
    expect(screen.getByText("Inside")).toBeOnTheScreen();
  });

  it("gives the overflow menu a default label", async () => {
    await render(
      <MoreButton
        actions={[{ key: "a", label: "Report", onPress: jest.fn() }]}
      />,
    );
    expectMinTarget(screen.getByRole("button", { name: "More actions" }));
  });
});
