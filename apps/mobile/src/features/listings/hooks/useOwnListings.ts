import {
  queryKeys,
  selectFeed,
  useApiClient,
  userListingsOptions,
} from "@marketplace/api-client/query";
import type { ListingDetail } from "@marketplace/shared";
import { useInfiniteQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useMemo } from "react";
import { usePaginationOptions } from "@/data";
import { useSession } from "@/features/session";

export function useIsOwnListing(): (listingId: string) => boolean {
  const api = useApiClient();
  const queryClient = useQueryClient();
  const pagination = usePaginationOptions();
  const { status, user } = useSession();
  const me = status === "signedIn" ? (user?.id ?? null) : null;
  const own = useInfiniteQuery({
    ...userListingsOptions(api, me ?? "", pagination),
    select: selectFeed,
    enabled: me !== null,
  });
  const ownIds = useMemo(
    () => new Set(own.data?.listings.map((listing) => listing.id) ?? []),
    [own.data],
  );
  return useCallback(
    (listingId: string) => {
      if (me === null) return false;
      if (ownIds.has(listingId)) return true;
      const detail = queryClient.getQueryData<ListingDetail>(
        queryKeys.listings.detail(listingId),
      );
      return detail?.seller?.id === me;
    },
    [me, ownIds, queryClient],
  );
}
