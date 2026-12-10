import type { ListingDetailImage } from "@marketplace/shared";
import { Image } from "expo-image";
import { type ReactNode, useState } from "react";
import {
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Pressable,
  ScrollView,
  View,
} from "react-native";
import { durations } from "@/theme";
import { Icon } from "@/ui";
import { useReduceMotion } from "../hooks/useReduceMotion";
import { listingsCopy } from "../model/copy";

export type PhotoCarouselProps = {
  title: string;
  images: readonly ListingDetailImage[];
  onOpen: (index: number) => void;
  overlay?: ReactNode;
};

export function PhotoCarousel({
  title,
  images,
  onOpen,
  overlay,
}: PhotoCarouselProps) {
  const [width, setWidth] = useState(0);
  const [index, setIndex] = useState(0);
  const reduceMotion = useReduceMotion();
  const total = images.length;

  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (width === 0) return;
    const next = Math.round(event.nativeEvent.contentOffset.x / width);
    if (next !== index) setIndex(Math.max(0, Math.min(total - 1, next)));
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
        <ScrollView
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
                alt=""
              />
            </Pressable>
          ))}
        </ScrollView>
      )}
      {total > 1 ? (
        <View
          pointerEvents="none"
          className="absolute inset-x-0 bottom-3 flex-row items-center justify-center gap-1.5"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          {images.map((image, position) => (
            <View
              key={image.id}
              className={
                position === index
                  ? "h-2 w-2 rounded-full bg-on-tint"
                  : "h-2 w-2 rounded-full bg-overlay"
              }
            />
          ))}
        </View>
      ) : null}
      {overlay ? (
        <View className="absolute top-3 right-3">{overlay}</View>
      ) : null}
    </View>
  );
}
