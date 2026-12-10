import { formatPrice, type ListingSummary } from "@marketplace/shared";
import { memo, useCallback, useMemo } from "react";
import { deviceLocale, ListingCard, type MenuAction } from "@/ui";
import { useFavoriteToggle } from "../hooks/useFavorite";
import { favoritesCopy } from "../model/copy";
import { shareListing } from "../model/share";
import { FavoriteHeart } from "./FavoriteHeart";

export type FavoriteListingCardProps = {
  listing: ListingSummary;
  onOpen: (id: string) => void;
};

function FavoriteListingCardView({
  listing,
  onOpen,
}: FavoriteListingCardProps) {
  const { id, title, price, city, images } = listing;
  const toggle = useFavoriteToggle(id, { undoOnRemove: true });
  const onToggle = useCallback(
    (next: boolean) => {
      toggle(next);
    },
    [toggle],
  );
  const onPress = useCallback(() => onOpen(id), [onOpen, id]);
  const menuActions = useMemo<MenuAction[]>(
    () => [
      {
        key: "unfavorite",
        label: favoritesCopy.unfavorite,
        icon: "heart",
        onPress: () => {
          toggle(false);
        },
      },
      {
        key: "share",
        label: favoritesCopy.share,
        icon: "share",
        onPress: () => {
          shareListing(id, title);
        },
      },
    ],
    [toggle, id, title],
  );
  return (
    <ListingCard
      testID={`favorite-card-${id}`}
      title={title}
      priceText={formatPrice(price, deviceLocale())}
      city={city}
      imageUrl={images[0]?.url ?? null}
      onPress={onPress}
      menuActions={menuActions}
      accessory={<FavoriteHeart favorited onToggle={onToggle} title={title} />}
    />
  );
}

export const FavoriteListingCard = memo(FavoriteListingCardView);
