import type { ListingSummary } from "@marketplace/shared";
import { useCallback } from "react";
import { useFavoriteIdSet } from "@/features/favorites";
import { BrowseCard } from "../components/BrowseCard";
import { useListingActions } from "./useListingActions";
import { useIsOwnListing } from "./useOwnListings";

export function listingKey(listing: ListingSummary): string {
  return listing.id;
}

export function useBrowseCards(allOwn = false) {
  const favorites = useFavoriteIdSet();
  const isOwn = useIsOwnListing();
  const { actions } = useListingActions();
  return useCallback(
    (listing: ListingSummary) => (
      <BrowseCard
        listing={listing}
        favorited={favorites.has(listing.id)}
        own={allOwn || isOwn(listing.id)}
        actions={actions}
      />
    ),
    [favorites, isOwn, allOwn, actions],
  );
}
