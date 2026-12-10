import { useListing } from "@marketplace/api-client/query";
import type { ListingDetail } from "@marketplace/shared";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback } from "react";
import { View } from "react-native";
import { describeApiError } from "@/data";
import {
  FavoriteHeart,
  useFavoriteIdSet,
  useFavoriteToggle,
  useIsOnline,
} from "@/features/favorites";
import { useBlockUser } from "@/features/moderation";
import { useSession } from "@/features/session";
import {
  Button,
  Chip,
  ErrorState,
  IconButton,
  type MenuAction,
  MoreButton,
  QueryState,
  ScreenScroll,
  Text,
} from "@/ui";
import { GoneState } from "../components/GoneState";
import { PhotoCarousel } from "../components/PhotoCarousel";
import { SellerCard } from "../components/SellerCard";
import { ListingDetailSkeleton } from "../components/Skeletons";
import { useListingActions } from "../hooks/useListingActions";
import { listingsCopy } from "../model/copy";
import { postedDate, priceText } from "../model/format";
import { idParam } from "../model/params";
import { routes } from "../model/routes";

export type ListingDetailScreenProps = {
  id: string | null;
};

function goneState() {
  return <GoneState title={listingsCopy.goneTitle} body={listingsCopy.gone} />;
}

function ListingContent({ listing }: { listing: ListingDetail }) {
  const router = useRouter();
  const { user, isAdmin } = useSession();
  const online = useIsOnline();
  const { actions, deleting } = useListingActions();
  const favorited = useFavoriteIdSet().has(listing.id);
  const toggle = useFavoriteToggle(listing.id);
  const onToggle = useCallback(
    (next: boolean) => {
      toggle(next);
    },
    [toggle],
  );
  const seller = listing.seller;
  const isOwner = user !== null && seller?.id === user.id;
  const canDelete = isOwner || isAdmin;
  const sellerName = seller?.name?.trim() || listingsCopy.unnamed;

  const blocking = useBlockUser();
  const sellerBlocked = seller ? blocking.isBlocked(seller.id) : false;
  const blockActions: MenuAction[] =
    seller && !isOwner && blocking.enabled
      ? [
          sellerBlocked
            ? {
                key: "unblock",
                label: listingsCopy.unblockSeller,
                icon: "block",
                disabled: blocking.pending,
                onPress: () => {
                  void blocking.unblock(seller, { confirm: true });
                },
              }
            : {
                key: "block",
                label: listingsCopy.blockSeller,
                icon: "block",
                destructive: true,
                disabled: blocking.pending,
                onPress: () => {
                  void blocking.block(seller);
                },
              },
        ]
      : [];

  const leave = () => {
    if (router.canGoBack()) router.back();
    else router.replace(routes.browse);
  };

  const menu: MenuAction[] = [
    ...(isOwner
      ? [
          {
            key: "share",
            label: listingsCopy.share,
            icon: "share" as const,
            onPress: () => actions.share(listing.id, listing.title),
          },
          {
            key: "edit",
            label: listingsCopy.edit,
            icon: "edit" as const,
            onPress: () => actions.edit(listing.id),
          },
        ]
      : [
          {
            key: "report",
            label: listingsCopy.report,
            icon: "flag" as const,
            onPress: () => {
              actions.report(listing.id);
            },
          },
          ...blockActions,
        ]),
    ...(canDelete
      ? [
          {
            key: "delete",
            label: listingsCopy.delete,
            icon: "trash" as const,
            destructive: true,
            disabled: deleting,
            onPress: () => {
              actions.remove(listing.id, leave);
            },
          },
        ]
      : []),
  ];

  const location = listing.city?.trim() || listingsCopy.locationUnknown;
  const date = postedDate(listing.created_at);

  return (
    <>
      <Stack.Screen
        options={{
          title: "",
          headerRight: () => (
            <View className="flex-row items-center gap-1">
              <IconButton
                testID="listing-share"
                icon="share"
                accessibilityLabel={listingsCopy.shareListing}
                onPress={() => actions.share(listing.id, listing.title)}
              />
              <MoreButton
                testID="listing-more"
                actions={menu}
                title={listing.title}
                accessibilityLabel={listingsCopy.more}
              />
            </View>
          ),
        }}
      />
      <ScreenScroll testID="listing-detail">
        <PhotoCarousel
          title={listing.title}
          images={listing.images}
          onOpen={(index) => router.push(routes.photos(listing.id, index))}
          overlay={
            isOwner ? undefined : (
              <FavoriteHeart
                favorited={favorited}
                onToggle={onToggle}
                title={listing.title}
              />
            )
          }
        />
        <View className="gap-3 p-4">
          {listing.category ? (
            <View className="flex-row">
              <Chip label={listing.category.name} />
            </View>
          ) : null}
          <Text variant="title2" weight="semibold" accessibilityRole="header">
            {listing.title}
          </Text>
          <Text variant="title1" weight="bold" testID="listing-price">
            {priceText(listing.price)}
          </Text>
          <Text variant="subheadline" tone="secondary">
            {date ? `${location} · ${date}` : location}
          </Text>
          {isOwner ? (
            <Button
              testID="listing-edit"
              label={listingsCopy.editListing}
              icon="edit"
              variant="tinted"
              fullWidth
              disabled={!online}
              onPress={() => actions.edit(listing.id)}
            />
          ) : seller ? (
            <Button
              testID="listing-message"
              label={listingsCopy.messageSeller}
              icon="chat"
              fullWidth
              onPress={() => {
                actions.message(listing.id, seller.id);
              }}
            />
          ) : null}
          {listing.description ? (
            <View className="mt-2 gap-1">
              <Text variant="headline" accessibilityRole="header">
                {listingsCopy.description}
              </Text>
              <Text selectable>{listing.description}</Text>
            </View>
          ) : null}
          <View className="mt-2 gap-2">
            {seller ? (
              <>
                <SellerCard
                  name={sellerName}
                  avatarUrl={seller.avatarUrl}
                  onPress={() => router.push(routes.profile(seller.id))}
                />
                <Button
                  testID="listing-see-all"
                  label={listingsCopy.seeAllBy(sellerName)}
                  variant="plain"
                  onPress={() => router.push(routes.userListings(seller.id))}
                  className="self-start"
                />
              </>
            ) : (
              <Text tone="secondary">{listingsCopy.unknownSeller}</Text>
            )}
          </View>
        </View>
      </ScreenScroll>
    </>
  );
}

function ListingDetailLoaded({ id }: { id: string }) {
  const query = useListing(id);
  const online = useIsOnline();
  return (
    <View className="flex-1 bg-bg">
      <QueryState
        query={query}
        offline={!online}
        loading={<ListingDetailSkeleton />}
        renderError={(error, retry) => {
          const { kind, serverMessage } = describeApiError(error);
          if (kind === "not_found") return goneState();
          return (
            <ErrorState
              kind={kind}
              message={serverMessage ?? undefined}
              onRetry={retry}
              retrying={query.fetchStatus === "fetching"}
            />
          );
        }}
      >
        {(listing) => <ListingContent listing={listing} />}
      </QueryState>
    </View>
  );
}

export function ListingDetailScreen({ id }: ListingDetailScreenProps) {
  if (!id) {
    return (
      <>
        <Stack.Screen options={{ title: "" }} />
        {goneState()}
      </>
    );
  }
  return <ListingDetailLoaded id={id} />;
}

export function ListingDetailRoute() {
  const params = useLocalSearchParams<{ id: string }>();
  return <ListingDetailScreen id={idParam(params.id)} />;
}
