import { Image } from "expo-image";
import { useCallback, useMemo, useState } from "react";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { durations } from "@/theme";
import {
  DISMISS_DISTANCE,
  DOUBLE_TAP_ZOOM,
  MAX_ZOOM,
  type ZoomableImageProps,
} from "./ZoomableImage.types";

export function ZoomableImage({
  uri,
  label,
  width,
  height,
  reduceMotion,
  onZoomChange,
  onDismiss,
}: ZoomableImageProps) {
  const scale = useSharedValue(1);
  const savedScale = useSharedValue(1);
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const savedX = useSharedValue(0);
  const savedY = useSharedValue(0);
  const duration = reduceMotion ? 0 : durations.fast;
  const [zoomed, setZoomed] = useState(false);
  const reportZoom = useCallback(
    (next: boolean) => {
      setZoomed(next);
      onZoomChange(next);
    },
    [onZoomChange],
  );

  const gesture = useMemo(() => {
    const settle = (next: number) => {
      "worklet";
      scale.value = withTiming(next, { duration });
      savedScale.value = next;
      if (next === 1) {
        x.value = withTiming(0, { duration });
        y.value = withTiming(0, { duration });
        savedX.value = 0;
        savedY.value = 0;
      }
      scheduleOnRN(reportZoom, next > 1);
    };

    const pinch = Gesture.Pinch()
      .onUpdate((event) => {
        scale.value = Math.min(
          MAX_ZOOM,
          Math.max(0.8, savedScale.value * event.scale),
        );
      })
      .onEnd(() => {
        settle(scale.value < 1.05 ? 1 : scale.value);
      });

    const base = Gesture.Pan().averageTouches(true);
    const pan = (
      zoomed
        ? base.minDistance(1)
        : base.activeOffsetY([-12, 12]).failOffsetX([-12, 12])
    )
      .onUpdate((event) => {
        if (savedScale.value > 1) {
          x.value = savedX.value + event.translationX;
          y.value = savedY.value + event.translationY;
        } else {
          y.value = Math.max(0, event.translationY);
        }
      })
      .onEnd((event) => {
        if (savedScale.value > 1) {
          savedX.value = x.value;
          savedY.value = y.value;
          return;
        }
        if (event.translationY > DISMISS_DISTANCE) {
          scheduleOnRN(onDismiss);
          return;
        }
        y.value = withTiming(0, { duration });
      });

    const doubleTap = Gesture.Tap()
      .numberOfTaps(2)
      .onEnd(() => {
        settle(savedScale.value > 1 ? 1 : DOUBLE_TAP_ZOOM);
      });

    return Gesture.Simultaneous(pinch, pan, doubleTap);
  }, [
    duration,
    zoomed,
    onDismiss,
    reportZoom,
    savedScale,
    savedX,
    savedY,
    scale,
    x,
    y,
  ]);

  const style = useAnimatedStyle(() => ({
    transform: [
      { translateX: x.value },
      { translateY: y.value },
      { scale: scale.value },
    ],
  }));

  return (
    <GestureDetector gesture={gesture}>
      <Animated.View
        accessible
        accessibilityRole="image"
        accessibilityLabel={label}
        style={[{ width, height }, style]}
      >
        <Image
          source={{ uri }}
          style={{ width: "100%", height: "100%" }}
          contentFit="contain"
          cachePolicy="memory-disk"
          recyclingKey={uri}
          transition={duration}
          accessible={false}
          accessibilityIgnoresInvertColors
          alt=""
          accessibilityLabel=""
        />
      </Animated.View>
    </GestureDetector>
  );
}
