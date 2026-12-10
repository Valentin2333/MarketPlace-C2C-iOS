import { useListing } from "@marketplace/api-client/query";
import type { ListingDetail } from "@marketplace/shared";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import {
  type ComponentRef,
  useCallback,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from "react";
import {
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Platform,
  ScrollView,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useIsOnline } from "@/features/favorites";
import { useReduceMotion } from "@/platform/a11y";
import { IconButton, QueryState, Skeleton, Text } from "@/ui";
import { GoneState } from "../components/GoneState";
import { ZoomableImage } from "../components/ZoomableImage";
import { listingsCopy } from "../model/copy";
import { idParam, indexParam } from "../model/params";
import { routes } from "../model/routes";
import { shareUrl } from "../model/share";

export const PHOTO_VIEWER_BACKDROP = "#000000";

const isWeb = Platform.OS === "web";

export type PhotoViewerScreenProps = {
  id: string | null;
  initialIndex: number;
};

function Viewer({
  listing,
  initialIndex,
  onClose,
}: {
  listing: ListingDetail;
  initialIndex: number;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const reduceMotion = useReduceMotion();
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const total = listing.images.length;
  const start = Math.min(initialIndex, Math.max(0, total - 1));
  const [index, setIndex] = useState(start);
  const [zoomed, setZoomed] = useState(false);
  const [size, setSize] = useState<{ width: number; height: number } | null>(
    null,
  );

  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (!size) return;
    const next = Math.round(event.nativeEvent.contentOffset.x / size.width);
    if (next !== index && next >= 0 && next < total) setIndex(next);
  };

  const onZoomChange = useCallback((next: boolean) => setZoomed(next), []);

  const goTo = (next: number) => {
    if (!size || next < 0 || next >= total) return;
    setIndex(next);
    scrollRef.current?.scrollTo({
      x: next * size.width,
      animated: !reduceMotion,
    });
  };

  const onKey = useEffectEvent((key: string) => {
    if (key === "ArrowRight") goTo(index + 1);
    else if (key === "ArrowLeft") goTo(index - 1);
    else if (key === "Escape") onClose();
  });
  useEffect(() => {
    if (!isWeb || typeof window === "undefined") return;
    const listener = (event: KeyboardEvent) => onKey(event.key);
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, []);

  return (
    <View
      className="flex-1"
      style={{ backgroundColor: PHOTO_VIEWER_BACKDROP }}
      testID="photo-viewer"
      onLayout={(event) => {
        const { width, height } = event.nativeEvent.layout;
        const first = size === null;
        setSize({ width, height });
        if (first && start > 0) {
          requestAnimationFrame(() =>
            scrollRef.current?.scrollTo({ x: start * width, animated: false }),
          );
        }
      }}
    >
      {size ? (
        <ScrollView
          ref={scrollRef}
          horizontal
          pagingEnabled
          scrollEnabled={!zoomed}
          showsHorizontalScrollIndicator={false}
          onScroll={onScroll}
          scrollEventThrottle={32}
          contentOffset={{ x: start * size.width, y: 0 }}
        >
          {listing.images.map((image, position) => (
            <ZoomableImage
              key={image.id}
              uri={image.url}
              label={listingsCopy.photo(position + 1, total, listing.title)}
              width={size.width}
              height={size.height}
              reduceMotion={reduceMotion}
              onZoomChange={onZoomChange}
              onDismiss={onClose}
            />
          ))}
        </ScrollView>
      ) : null}
      <View
        pointerEvents="box-none"
        className="absolute inset-x-0 flex-row items-center justify-between px-4"
        style={{ top: insets.top + 8 }}
      >
        <IconButton
          testID="photo-viewer-close"
          icon="close"
          variant="glass"
          accessibilityLabel={listingsCopy.closePhotos}
          onPress={onClose}
        />
        {total > 1 ? (
          <View className="rounded-full bg-elevated px-3 py-1">
            <Text
              variant="subheadline"
              weight="semibold"
              accessibilityLiveRegion="polite"
            >
              {listingsCopy.pageIndicator(index + 1, total)}
            </Text>
          </View>
        ) : null}
        <IconButton
          icon="share"
          variant="glass"
          accessibilityLabel={listingsCopy.shareListing}
          onPress={() => shareUrl(`/listings/${listing.id}`, listing.title)}
        />
      </View>
      {isWeb && total > 1 ? (
        <View
          pointerEvents="box-none"
          className="absolute inset-x-0 top-1/2 flex-row justify-between px-4"
        >
          <IconButton
            testID="photo-viewer-previous"
            icon="chevron.left"
            variant="glass"
            accessibilityLabel={listingsCopy.previousPhoto}
            disabled={index === 0}
            onPress={() => goTo(index - 1)}
          />
          <IconButton
            testID="photo-viewer-next"
            icon="chevron.right"
            variant="glass"
            accessibilityLabel={listingsCopy.nextPhoto}
            disabled={index === total - 1}
            onPress={() => goTo(index + 1)}
          />
        </View>
      ) : null}
    </View>
  );
}

export function PhotoViewerScreen({
  id,
  initialIndex,
}: PhotoViewerScreenProps) {
  const router = useRouter();
  const online = useIsOnline();
  const query = useListing(id ?? "");
  const onClose = useCallback(() => {
    if (router.canGoBack()) router.back();
    else if (id) router.replace(routes.listing(id));
    else router.replace(routes.browse);
  }, [router, id]);

  return (
    <View className="flex-1 bg-bg">
      <Stack.Screen
        options={{
          presentation: "fullScreenModal",
          headerShown: false,
          animation: "fade",
        }}
      />
      {id ? (
        <QueryState
          query={query}
          offline={!online}
          loading={<Skeleton height="100%" className="rounded-none" />}
          errorCopy={{
            not_found: {
              title: listingsCopy.goneTitle,
              body: listingsCopy.gone,
            },
          }}
        >
          {(listing) => (
            <Viewer
              listing={listing}
              initialIndex={initialIndex}
              onClose={onClose}
            />
          )}
        </QueryState>
      ) : (
        <GoneState title={listingsCopy.goneTitle} body={listingsCopy.gone} />
      )}
    </View>
  );
}

export function PhotoViewerRoute() {
  const params = useLocalSearchParams<{ id: string; index?: string }>();
  return (
    <PhotoViewerScreen
      id={idParam(params.id)}
      initialIndex={indexParam(params.index)}
    />
  );
}
