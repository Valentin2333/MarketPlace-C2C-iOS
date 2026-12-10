import type { ListingSummary } from "@marketplace/shared";
import { memo, useCallback, useMemo } from "react";
import { FavoriteHeart, useFavoriteToggle } from "@/features/favorites";
import { ListingCard, type MenuAction } from "@/ui";
import { useListingActions } from "../hooks/useListingActions";
import { listingsCopy } from "../model/copy";
import { isNewListing, priceText } from "../model/format";

export type BrowseCardProps = {
  listing: ListingSummary;
  onOpen: (id: string) => void;
};

function BrowseCardView({ listing, onOpen }: BrowseCardProps) {
  const { id, title, price, city, images, created_at } = listing;
  const { favorited, toggle } = useFavoriteToggle(id);
  const { share, report } = useListingActions();
  const onPress = useCallback(() => onOpen(id), [onOpen, id]);
  const menuActions = useMemo<MenuAction[]>(
    () => [
      {
        key: "favorite",
        label: favorited ? listingsCopy.unfavorite : listingsCopy.favorite,
        icon: "heart",
        onPress: () => {
          toggle(!favorited);
        },
      },
      {
        key: "share",
        label: listingsCopy.share,
        icon: "share",
        onPress: () => share(id, title),
      },
      {
        key: "report",
        label: listingsCopy.report,
        icon: "flag",
        onPress: () => {
          report(id);
        },
      },
    ],
    [favorited, toggle, share, report, id, title],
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
      accessory={<FavoriteHeart listingId={id} title={title} />}
    />
  );
}

export const BrowseCard = memo(BrowseCardView);
