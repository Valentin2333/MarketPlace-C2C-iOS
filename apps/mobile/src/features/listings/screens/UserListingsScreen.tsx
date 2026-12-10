import { usePublicUser } from "@marketplace/api-client/query";
import type { ListingSummary } from "@marketplace/shared";
import { Stack, useRouter } from "expo-router";
import { useCallback } from "react";
import { View } from "react-native";
import { useIsOnline } from "@/features/favorites";
import { useSession } from "@/features/session";
import { ListingGrid, ListingGridLoading, QueryState } from "@/ui";
import { BrowseCard } from "../components/BrowseCard";
import { GoneState } from "../components/GoneState";
import { useUserFeed } from "../hooks/useFeed";
import { listingsCopy } from "../model/copy";
import { routes } from "../model/routes";

export type UserListingsScreenProps = { id: string | null };

function listingKey(listing: ListingSummary): string {
  return listing.id;
}

function UserListings({ id }: { id: string }) {
  const router = useRouter();
  const { user } = useSession();
  const online = useIsOnline();
  const profile = usePublicUser(id);
  const { query, reset } = useUserFeed(id);
  const isMe = user?.id === id;
  const name = profile.data?.name?.trim() || listingsCopy.unnamed;
  const title = isMe
    ? listingsCopy.myListings
    : profile.data
      ? listingsCopy.userListingsTitle(name)
      : "";

  const onOpen = useCallback(
    (listingId: string) => router.push(routes.listing(listingId)),
    [router],
  );
  const renderItem = useCallback(
    (listing: ListingSummary) => (
      <BrowseCard listing={listing} onOpen={onOpen} />
    ),
    [onOpen],
  );
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = query;
  const onEndReached = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage) fetchNextPage();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  return (
    <View className="flex-1 bg-bg" testID="user-listings">
      <Stack.Screen options={{ title }} />
      <QueryState
        query={query}
        offline={!online}
        isEmpty={(data) => data.listings.length === 0}
        loading={<ListingGridLoading />}
        empty={{
          icon: "box",
          title: listingsCopy.userListingsEmpty,
          action: {
            label: listingsCopy.browseListings,
            variant: "tinted",
            onPress: () => router.navigate(routes.browse),
          },
        }}
      >
        {(data) => (
          <ListingGrid
            data={data.listings}
            keyExtractor={listingKey}
            renderItem={renderItem}
            onEndReached={onEndReached}
            loadingMore={isFetchingNextPage}
            loadMoreError={query.isFetchNextPageError}
            onRetryLoadMore={onEndReached}
            onRefresh={reset}
          />
        )}
      </QueryState>
    </View>
  );
}

export function UserListingsScreen({ id }: UserListingsScreenProps) {
  if (!id) {
    return (
      <GoneState
        title={listingsCopy.profileGoneTitle}
        body={listingsCopy.profileGone}
      />
    );
  }
  return <UserListings id={id} />;
}
