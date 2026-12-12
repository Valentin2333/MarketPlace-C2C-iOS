import { useApiClient, useUserListings } from "@marketplace/api-client/query";
import type { ListingSummary } from "@marketplace/shared";
import { Stack, useFocusEffect, useRouter } from "expo-router";
import { type ReactElement, useCallback, useEffect, useMemo } from "react";
import { FlatList, Platform, View } from "react-native";
import { usePaginationOptions } from "@/data";
import { REGISTER_PATH, useRequireAuth, useSession } from "@/features/session";
import { useIsOnline } from "@/platform/network";
import {
  Button,
  Card,
  continuousCorners,
  cx,
  EmptyState,
  Icon,
  IconButton,
  LoadingState,
  PullToRefresh,
  QueryState,
  SectionHeader,
  SkeletonList,
  Text,
  useBottomBarClearance,
} from "@/ui";
import { MyListingRow } from "../components/MyListingRow";
import { userListingImageUrls } from "../hooks/serverImages";
import {
  claimLaunchFlush,
  draftStore,
  LAUNCH_ID,
  orphanStore,
} from "../hooks/stores";
import { useListingActions } from "../hooks/useListingActions";
import { sellCopy } from "../model/copy";
import { draftUploadUrls } from "../model/draft";
import { flushOrphans } from "../model/orphans";
import { listingHref, NEW_LISTING_PATH } from "./CreateListingScreen";

const SELL_PATH = "/sell";

function SellCta({
  online,
  onPress,
}: {
  online: boolean;
  onPress: () => void;
}) {
  return (
    <Card padded={false} className="mx-4 mt-4 gap-4 p-5">
      <View className="flex-row items-center gap-3">
        <View
          className="h-11 w-11 items-center justify-center rounded-md bg-tint-muted"
          style={continuousCorners}
        >
          <Icon name="tag.fill" size={22} color="tint" />
        </View>
        <Text variant="title3" accessibilityRole="header" className="flex-1">
          {sellCopy.ctaTitle}
        </Text>
      </View>
      <Button
        label={sellCopy.listAnItem}
        icon="plus"
        size="large"
        fullWidth
        disabled={!online}
        accessibilityHint={online ? undefined : sellCopy.offlineAction}
        testID="list-an-item"
        onPress={onPress}
      />
      {online ? null : (
        <Text variant="footnote" tone="secondary">
          {sellCopy.offlineAction}
        </Text>
      )}
    </Card>
  );
}

function RowSeparator() {
  return (
    <View className="mx-4 bg-surface">
      <View className="ml-[92px] h-px bg-separator" />
    </View>
  );
}

function GuestSell({ onLogIn }: { onLogIn: () => void }) {
  const router = useRouter();
  return (
    <EmptyState
      icon="tag"
      title={sellCopy.guestTitle}
      body={sellCopy.guest}
      action={{ label: sellCopy.logIn, onPress: onLogIn }}
      secondaryAction={{
        label: sellCopy.createAccount,
        onPress: () => router.push(REGISTER_PATH),
      }}
      testID="sell-guest"
    />
  );
}

function SignedInSell({ userId }: { userId: string }) {
  const router = useRouter();
  const api = useApiClient();
  const online = useIsOnline();
  const pagination = usePaginationOptions();
  const query = useUserListings(userId, pagination);
  const actions = useListingActions();
  const { refetch } = query;

  useFocusEffect(
    useCallback(() => {
      refetch();
    }, [refetch]),
  );

  useEffect(() => {
    if (!online || !claimLaunchFlush(userId)) return;
    draftStore
      .load(userId)
      .then((draft) =>
        flushOrphans({
          store: orphanStore,
          userId,
          sessionId: LAUNCH_ID,
          keep: draftUploadUrls(draft),
          usedUrls: () => userListingImageUrls(api, userId),
          deleteUploads: (urls) => api.uploads.delete(urls),
        }),
      )
      .catch(() => undefined);
  }, [api, online, userId]);

  const openNew = useCallback(() => router.push(NEW_LISTING_PATH), [router]);
  const open = useCallback(
    (id: string) => router.push(listingHref(id)),
    [router],
  );
  const refresh = useCallback(() => refetch(), [refetch]);

  const cta = <SellCta online={online} onPress={openNew} />;

  return (
    <>
      <Stack.Screen
        options={{
          headerRight: () => (
            <View className="flex-row items-center">
              {Platform.OS === "web" ? (
                <IconButton
                  icon="refresh"
                  accessibilityLabel="Refresh"
                  onPress={refresh}
                />
              ) : null}
              <IconButton
                icon="plus"
                accessibilityLabel={sellCopy.listAnItem}
                disabled={!online}
                onPress={openNew}
              />
            </View>
          ),
        }}
      />
      <QueryState
        query={query}
        offline={!online}
        loading={
          <View className="flex-1 bg-bg">
            {cta}
            <LoadingState label="Loading your listings…" />
          </View>
        }
      >
        {(data) => (
          <ListingList
            listings={data.listings}
            total={data.pages[0]?.total ?? null}
            header={cta}
            online={online}
            actions={actions}
            onOpen={open}
            onRefresh={refresh}
            onEndReached={() => {
              if (query.hasNextPage && !query.isFetchingNextPage) {
                query.fetchNextPage();
              }
            }}
            loadingMore={query.isFetchingNextPage}
          />
        )}
      </QueryState>
    </>
  );
}

type ListingListProps = {
  listings: ListingSummary[];
  total: number | null;
  header: ReactElement;
  online: boolean;
  actions: ReturnType<typeof useListingActions>;
  onOpen: (id: string) => void;
  onRefresh: () => unknown;
  onEndReached: () => void;
  loadingMore: boolean;
};

function ListingList({
  listings,
  total,
  header,
  online,
  actions,
  onOpen,
  onRefresh,
  onEndReached,
  loadingMore,
}: ListingListProps) {
  const bottomBarClearance = useBottomBarClearance();
  const count = total ?? listings.length;
  const listHeader = useMemo(
    () => (
      <View className="gap-7">
        {header}
        {listings.length > 0 ? (
          <SectionHeader
            title={`${sellCopy.yourListings} (${count})`}
            className="mx-4"
          />
        ) : null}
      </View>
    ),
    [header, listings.length, count],
  );
  return (
    <FlatList
      data={listings}
      keyExtractor={(item) => item.id}
      contentInsetAdjustmentBehavior="automatic"
      className="flex-1 bg-bg"
      contentContainerStyle={{ paddingBottom: bottomBarClearance }}
      ListHeaderComponent={listHeader}
      ListEmptyComponent={
        <EmptyState
          icon="tag"
          title={sellCopy.emptyTitle}
          body={sellCopy.empty}
          testID="sell-empty"
        />
      }
      ListFooterComponent={
        loadingMore ? <SkeletonList rows={2} label="Loading more" /> : undefined
      }
      ItemSeparatorComponent={RowSeparator}
      renderItem={({ item, index }) => (
        <View
          className={cx(
            "mx-4 overflow-hidden bg-surface",
            index === 0 && "rounded-t-lg",
            index === listings.length - 1 && "rounded-b-lg",
          )}
        >
          <MyListingRow
            listing={item}
            actions={actions.menuFor(item, online)}
            deleting={actions.deletingId === item.id}
            onOpen={onOpen}
          />
        </View>
      )}
      onEndReached={onEndReached}
      onEndReachedThreshold={0.5}
      refreshControl={<PullToRefresh onRefresh={onRefresh} />}
    />
  );
}

export function SellScreen() {
  const { status, user } = useSession();
  const requireAuth = useRequireAuth();
  const onLogIn = useCallback(() => {
    requireAuth({ returnTo: SELL_PATH });
  }, [requireAuth]);

  if (status === "signedIn" && user) return <SignedInSell userId={user.id} />;
  if (status === "restoring") {
    return (
      <View className="flex-1 bg-bg">
        <LoadingState label="Loading your listings…" />
      </View>
    );
  }
  return (
    <View className="flex-1 bg-bg">
      <GuestSell onLogIn={onLogIn} />
    </View>
  );
}
