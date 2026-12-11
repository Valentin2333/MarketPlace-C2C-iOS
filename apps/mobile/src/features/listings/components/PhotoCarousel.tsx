import type { ListingDetailImage } from "@marketplace/shared";
import { Image } from "expo-image";
import { type ComponentRef, type ReactNode, useRef, useState } from "react";
import {
  type AccessibilityActionEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Platform,
  Pressable,
  ScrollView,
  View,
} from "react-native";
import { useReduceMotion } from "@/platform/a11y";
import { durations } from "@/theme";
import { Icon } from "@/ui";
import { listingsCopy } from "../model/copy";

export type PhotoCarouselProps = {
  title: string;
  images: readonly ListingDetailImage[];
  onOpen: (index: number) => void;
  overlay?: ReactNode;
};

const adjustableActions = [
  { name: "increment" },
  { name: "decrement" },
  { name: "activate" },
] as const;

export function PhotoCarousel({
  title,
  images,
  onOpen,
  overlay,
}: PhotoCarouselProps) {
  const [width, setWidth] = useState(0);
  const [index, setIndex] = useState(0);
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const reduceMotion = useReduceMotion();
  const total = images.length;
  const adjustable = Platform.OS !== "web" && total > 0;

  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (width === 0) return;
    const next = Math.round(event.nativeEvent.contentOffset.x / width);
    if (next !== index) setIndex(Math.max(0, Math.min(total - 1, next)));
  };

  const goTo = (next: number) => {
    const clamped = Math.max(0, Math.min(total - 1, next));
    setIndex(clamped);
    scrollRef.current?.scrollTo({
      x: clamped * width,
      animated: !reduceMotion,
    });
  };

  const onAccessibilityAction = (event: AccessibilityActionEvent) => {
    const action = event.nativeEvent.actionName;
    if (action === "increment") goTo(index + 1);
    else if (action === "decrement") goTo(index - 1);
    else if (action === "activate") onOpen(index);
  };

  return (
    <View
      testID="photo-carousel"
      className="aspect-[4/3] w-full overflow-hidden bg-skeleton"
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
    >
      {total === 0 ? (
        <View
          accessible
          accessibilityRole="image"
          accessibilityLabel={listingsCopy.noPhotos}
          className="flex-1 items-center justify-center"
        >
          <Icon name="photo" size={44} color="labelTertiary" />
        </View>
      ) : (
        <View
          className="flex-1"
          testID="photo-carousel-pager"
          accessible={adjustable}
          accessibilityRole={adjustable ? "adjustable" : undefined}
          accessibilityLabel={
            adjustable ? listingsCopy.photo(index + 1, total, title) : undefined
          }
          accessibilityHint={adjustable ? listingsCopy.photoHint : undefined}
          accessibilityActions={adjustable ? adjustableActions : undefined}
          onAccessibilityAction={adjustable ? onAccessibilityAction : undefined}
        >
          <ScrollView
            ref={scrollRef}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            onScroll={onScroll}
            scrollEventThrottle={32}
            className="flex-1"
          >
            {images.map((image, position) => (
              <Pressable
                key={image.id}
                onPress={() => onOpen(position)}
                accessible={!adjustable}
                accessibilityRole="button"
                accessibilityLabel={listingsCopy.photo(
                  position + 1,
                  total,
                  title,
                )}
                accessibilityHint={listingsCopy.photoHint}
                style={{ width: width || undefined }}
                className="h-full"
              >
                <Image
                  source={{ uri: image.url }}
                  style={{ width: "100%", height: "100%" }}
                  contentFit="cover"
                  cachePolicy="memory-disk"
                  recyclingKey={image.url}
                  transition={reduceMotion ? 0 : durations.fast}
                  accessible={false}
                  accessibilityIgnoresInvertColors
                  alt=""
                  accessibilityLabel=""
                />
              </Pressable>
            ))}
          </ScrollView>
        </View>
      )}
      {total > 1 ? (
        <View
          pointerEvents="none"
          className="absolute inset-x-0 bottom-3 items-center"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          <View className="flex-row items-center gap-1.5 rounded-full border border-separator bg-glass px-2 py-1.5">
            {images.map((image, position) => (
              <View
                key={image.id}
                className={
                  position === index
                    ? "h-2 w-2 rounded-full bg-label"
                    : "h-1.5 w-1.5 rounded-full bg-label-tertiary"
                }
              />
            ))}
          </View>
        </View>
      ) : null}
      {overlay ? (
        <View className="absolute top-3 right-3">{overlay}</View>
      ) : null}
    </View>
  );
}
