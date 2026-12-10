import { Image } from "expo-image";
import { useState } from "react";
import { Pressable, View } from "react-native";
import {
  DOUBLE_TAP_ZOOM,
  type ZoomableImageProps,
} from "./ZoomableImage.types";

export function ZoomableImage({
  uri,
  label,
  width,
  height,
  reduceMotion,
  onZoomChange,
}: ZoomableImageProps) {
  const [zoomed, setZoomed] = useState(false);
  const toggle = () => {
    const next = !zoomed;
    setZoomed(next);
    onZoomChange(next);
  };
  return (
    <Pressable
      onPress={toggle}
      accessibilityRole="image"
      accessibilityLabel={label}
      style={{ width, height, overflow: "hidden" }}
      className={zoomed ? "cursor-zoom-out" : "cursor-zoom-in"}
    >
      <View
        className={reduceMotion ? "flex-1" : "flex-1 transition-transform"}
        style={{ transform: [{ scale: zoomed ? DOUBLE_TAP_ZOOM : 1 }] }}
      >
        <Image
          source={{ uri }}
          style={{ width: "100%", height: "100%" }}
          contentFit="contain"
          cachePolicy="memory-disk"
          accessible={false}
          accessibilityIgnoresInvertColors
          alt=""
          accessibilityLabel=""
        />
      </View>
    </Pressable>
  );
}
