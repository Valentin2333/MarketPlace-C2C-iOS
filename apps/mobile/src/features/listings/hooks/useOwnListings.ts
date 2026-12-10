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

export interface OwnListingCheck {
  isOwn: (listingId: string) => boolean;
  known: boolean;
}

export function useIsOwnListing(): OwnListingCheck {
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
  const isOwn = useCallback(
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
  const known =
    status !== "restoring" && (me === null || own.isSuccess || own.isError);
  return useMemo(() => ({ isOwn, known }), [isOwn, known]);
}
