import { isHttpStatus } from "@marketplace/api-client";
import { useToggleFavorite } from "@marketplace/api-client/query";
import type { ListingSummary } from "@marketplace/shared";
import { type Href, useFocusEffect, useRouter } from "expo-router";
import { useCallback, useRef } from "react";
import { View } from "react-native";
import { REGISTER_PATH, useRequireAuth, useSession } from "@/features/session";
import {
  Button,
  EmptyState,
  ListingGrid,
  LoadingState,
  QueryState,
  showToast,
  Text,
} from "@/ui";
import { FavoriteListingCard } from "../components/FavoriteListingCard";
import {
  type FavoriteListingsData,
  useFavoriteListings,
} from "../hooks/useFavoriteListings";
import { useIsOnline } from "../hooks/useIsOnline";
import { favoritesCopy } from "../model/copy";

const FAVORITES_PATH = "/favorites";

function listingKey(listing: ListingSummary): string {
  return listing.id;
}

function GuestFavorites() {
  const requireAuth = useRequireAuth();
  const router = useRouter();
  return (
    <View className="flex-1 bg-bg" testID="favorites-guest">
      <EmptyState
        icon="heart"
        title={favoritesCopy.guestTitle}
        body={favoritesCopy.guestBody}
        action={{
          label: favoritesCopy.logIn,
          onPress: () => {
            requireAuth({ returnTo: FAVORITES_PATH });
          },
        }}
        secondaryAction={{
          label: favoritesCopy.createAccount,
          onPress: () => router.push(REGISTER_PATH),
        }}
      />
    </View>
  );
}

function useRemoveUnavailable() {
  const { mutateAsync, isPending } = useToggleFavorite();
  const remove = useCallback(
    async (ids: readonly string[]) => {
      const results = await Promise.allSettled(
        ids.map((listingId) => mutateAsync({ listingId, favorite: false })),
      );
      const failed = results.some(
        (result) =>
          result.status === "rejected" && !isHttpStatus(result.reason, 404),
      );
      showToast(
        failed
          ? { message: favoritesCopy.failed, tone: "danger" }
          : { message: favoritesCopy.removedUnavailable, tone: "success" },
      );
    },
    [mutateAsync],
  );
  return { remove, removing: isPending };
}

function SignedInFavorites() {
  const router = useRouter();
  const online = useIsOnline();
  const favorites = useFavoriteListings();
  const unavailable = useRemoveUnavailable();
  const { refresh } = favorites;
  const firstFocus = useRef(true);

  useFocusEffect(
    useCallback(() => {
      if (firstFocus.current) {
        firstFocus.current = false;
        return;
      }
      refresh();
    }, [refresh]),
  );

  const onOpen = useCallback(
    (id: string) => router.push(`/listings/${id}` as Href),
    [router],
  );
  const renderItem = useCallback(
    (listing: ListingSummary) => (
      <FavoriteListingCard listing={listing} onOpen={onOpen} />
    ),
    [onOpen],
  );
  const onEndReached = favorites.hasMore ? favorites.loadMore : undefined;

  const header = (data: FavoriteListingsData) => (
    <View className="gap-1 px-2 pb-4">
      <Text variant="subheadline" tone="secondary">
        {favoritesCopy.count(data.total)}
      </Text>
      {data.unavailable > 0 ? (
        <Text
          variant="footnote"
          tone="secondary"
          testID="favorites-unavailable"
        >
          {favoritesCopy.unavailable(data.unavailable)}
        </Text>
      ) : null}
      {data.unavailable > 0 ? (
        <Button
          testID="favorites-remove-unavailable"
          label={favoritesCopy.removeUnavailable}
          variant="plain"
          size="small"
          disabled={unavailable.removing}
          onPress={() => {
            unavailable.remove(data.unavailableIds);
          }}
          className="self-start"
        />
      ) : null}
    </View>
  );

  return (
    <View className="flex-1 bg-bg" testID="favorites-screen">
      <QueryState
        query={favorites.query}
        offline={!online}
        isEmpty={(data) => data.total === 0}
        empty={{
          icon: "heart",
          title: favoritesCopy.emptyTitle,
          body: favoritesCopy.emptyBody,
          action: {
            label: favoritesCopy.browse,
            onPress: () => router.navigate("/listings"),
          },
        }}
      >
        {(data) => (
          <ListingGrid
            testID="favorites-grid"
            data={data.listings}
            keyExtractor={listingKey}
            renderItem={renderItem}
            onEndReached={onEndReached}
            loadingMore={favorites.loadingMore}
            loadMoreError={favorites.loadMoreError}
            onRetryLoadMore={favorites.retryLoadMore}
            onRefresh={refresh}
            header={header(data)}
          />
        )}
      </QueryState>
    </View>
  );
}

export function FavoritesScreen() {
  const { status } = useSession();
  if (status === "restoring") {
    return (
      <View className="flex-1 bg-bg">
        <LoadingState />
      </View>
    );
  }
  return status === "signedIn" ? <SignedInFavorites /> : <GuestFavorites />;
}
