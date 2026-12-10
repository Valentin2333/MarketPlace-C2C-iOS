import type { ListingSummary } from "@marketplace/shared";
import { memo, useCallback, useMemo } from "react";
import { FavoriteHeart, useFavoriteToggle } from "@/features/favorites";
import { ListingCard, type MenuAction } from "@/ui";
import type { ListingActions } from "../hooks/useListingActions";
import { listingsCopy } from "../model/copy";
import { isNewListing, priceText } from "../model/format";

export type BrowseCardProps = {
  listing: ListingSummary;
  favorited: boolean;
  own: boolean;
  ownershipKnown?: boolean;
  actions: ListingActions;
};

function ownMenu(
  actions: ListingActions,
  id: string,
  title: string,
): MenuAction[] {
  return [
    {
      key: "share",
      label: listingsCopy.share,
      icon: "share",
      onPress: () => actions.share(id, title),
    },
    {
      key: "edit",
      label: listingsCopy.edit,
      icon: "edit",
      onPress: () => actions.edit(id),
    },
    {
      key: "delete",
      label: listingsCopy.delete,
      icon: "trash",
      destructive: true,
      onPress: () => {
        actions.remove(id);
      },
    },
  ];
}

function BrowseCardView({
  listing,
  favorited,
  own,
  ownershipKnown = true,
  actions,
}: BrowseCardProps) {
  const { id, title, price, city, images, created_at } = listing;
  const toggle = useFavoriteToggle(id);
  const onToggle = useCallback(
    (next: boolean) => {
      toggle(next);
    },
    [toggle],
  );
  const onPress = useCallback(() => actions.open(id), [actions, id]);
  const menuActions = useMemo<MenuAction[]>(
    () =>
      own
        ? ownMenu(actions, id, title)
        : [
            {
              key: "favorite",
              label: favorited
                ? listingsCopy.unfavorite
                : listingsCopy.favorite,
              icon: "heart",
              onPress: () => {
                toggle(!favorited);
              },
            },
            {
              key: "share",
              label: listingsCopy.share,
              icon: "share",
              onPress: () => actions.share(id, title),
            },
            {
              key: "report",
              label: listingsCopy.report,
              icon: "flag",
              onPress: () => {
                actions.report(id);
              },
            },
          ],
    [own, favorited, toggle, actions, id, title],
  );
  const fresh = isNewListing(created_at);
  return (
    <ListingCard
      testID={`listing-card-${id}`}
      title={title}
      priceText={priceText(price)}
      city={city}
      imageUrl={images[0]?.url ?? null}
      onPress={onPress}
      menuActions={menuActions}
      badgeLabel={fresh ? listingsCopy.newBadge : undefined}
      accessory={
        own || !ownershipKnown ? undefined : (
          <FavoriteHeart
            favorited={favorited}
            onToggle={onToggle}
            title={title}
          />
        )
      }
    />
  );
}

export const BrowseCard = memo(BrowseCardView);
