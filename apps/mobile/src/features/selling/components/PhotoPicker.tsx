import { Image } from "expo-image";
import { memo } from "react";
import { ActivityIndicator, ScrollView, View } from "react-native";
import { useColorTokens } from "@/theme";
import {
  Button,
  contextMenuProps,
  Icon,
  IconButton,
  type MenuAction,
  PressableScale,
  Text,
} from "@/ui";
import { sellCopy } from "../model/copy";
import { MAX_PHOTOS, photoLabel, type SellPhoto } from "../model/photos";

export type PhotoPickerProps = {
  photos: readonly SellPhoto[];
  disabled?: boolean;
  onAdd: () => void;
  onRemove: (key: string) => void;
  onSetCover: (key: string) => void;
  onMove: (key: string, offset: -1 | 1) => void;
  onRetry: () => void;
};

type TileProps = {
  photo: SellPhoto;
  index: number;
  total: number;
  disabled: boolean;
  onRemove: (key: string) => void;
  onSetCover: (key: string) => void;
  onMove: (key: string, offset: -1 | 1) => void;
  onRetry: () => void;
};

const PhotoTile = memo(function PhotoTile({
  photo,
  index,
  total,
  disabled,
  onRemove,
  onSetCover,
  onMove,
  onRetry,
}: TileProps) {
  const tokens = useColorTokens();
  const busy = photo.status === "uploading" || photo.status === "preparing";
  const broken = photo.status === "failed" || photo.status === "unreadable";
  const actions: MenuAction[] = [
    ...(index > 0
      ? [
          {
            key: "main",
            label: sellCopy.makeMain,
            onPress: () => onSetCover(photo.key),
          },
          {
            key: "left",
            label: sellCopy.moveLeft,
            onPress: () => onMove(photo.key, -1),
          },
        ]
      : []),
    ...(index < total - 1
      ? [
          {
            key: "right",
            label: sellCopy.moveRight,
            onPress: () => onMove(photo.key, 1),
          },
        ]
      : []),
    ...(photo.status === "failed"
      ? [{ key: "retry", label: sellCopy.retryUpload, onPress: onRetry }]
      : []),
    {
      key: "remove",
      label: sellCopy.removePhoto,
      destructive: true,
      onPress: () => onRemove(photo.key),
    },
  ];
  const menu = disabled ? {} : contextMenuProps(actions, sellCopy.photosLabel);

  return (
    <View className="w-24 gap-1" testID={`photo-tile-${index}`}>
      <View className="relative">
        <PressableScale
          {...menu}
          disabled={disabled}
          haptic="selection"
          onPress={() => onSetCover(photo.key)}
          accessibilityRole="button"
          accessibilityLabel={photoLabel(index, total, photo)}
          accessibilityHint={index === 0 ? undefined : sellCopy.makeMain}
          className={
            broken
              ? "h-24 w-24 overflow-hidden rounded-lg border-2 border-danger bg-skeleton"
              : "h-24 w-24 overflow-hidden rounded-lg border border-separator bg-skeleton"
          }
        >
          {photo.status === "unreadable" ? (
            <View className="flex-1 items-center justify-center">
              <Icon name="warning" size={24} color="danger" />
            </View>
          ) : (
            <View className="flex-1" aria-hidden>
              <Image
                source={{ uri: photo.uri }}
                contentFit="cover"
                style={{ width: "100%", height: "100%" }}
                accessible={false}
                alt=""
              />
            </View>
          )}
          {busy ? (
            <View className="absolute inset-0 items-center justify-center bg-overlay">
              <ActivityIndicator color={tokens.onTint} />
            </View>
          ) : null}
          {index === 0 ? (
            <View className="absolute bottom-1 left-1 rounded-sm bg-tint px-1.5 py-0.5">
              <Text variant="caption2" tone="onTint" weight="semibold">
                {sellCopy.mainBadge}
              </Text>
            </View>
          ) : null}
        </PressableScale>
        <View className="absolute -right-2 -top-2">
          <IconButton
            icon="close.circle"
            size={28}
            color="labelSecondary"
            variant="glass"
            disabled={disabled}
            accessibilityLabel={`${sellCopy.removePhoto} ${index + 1}`}
            onPress={() => onRemove(photo.key)}
          />
        </View>
      </View>
      {photo.status === "failed" ? (
        <Button
          label={sellCopy.retry}
          size="small"
          variant="tinted"
          icon="refresh"
          disabled={disabled}
          accessibilityLabel={`${sellCopy.retryUpload} ${index + 1}`}
          onPress={onRetry}
        />
      ) : total > 1 ? (
        <View className="flex-row justify-between">
          <IconButton
            icon="chevron.left"
            size={28}
            disabled={disabled || index === 0}
            accessibilityLabel={`${sellCopy.moveLeft}, photo ${index + 1}`}
            onPress={() => onMove(photo.key, -1)}
          />
          <IconButton
            icon="chevron.right"
            size={28}
            disabled={disabled || index === total - 1}
            accessibilityLabel={`${sellCopy.moveRight}, photo ${index + 1}`}
            onPress={() => onMove(photo.key, 1)}
          />
        </View>
      ) : null}
      {photo.error ? (
        <Text variant="caption2" tone="danger" numberOfLines={3}>
          {photo.error}
        </Text>
      ) : null}
    </View>
  );
});

export function PhotoPicker({
  photos,
  disabled = false,
  onAdd,
  onRemove,
  onSetCover,
  onMove,
  onRetry,
}: PhotoPickerProps) {
  const full = photos.length >= MAX_PHOTOS;
  return (
    <View className="gap-2">
      <View className="flex-row items-center justify-between px-4">
        <Text
          variant="footnote"
          tone="secondary"
          accessibilityRole="header"
          className="uppercase tracking-[0.3px]"
        >
          {sellCopy.photosLabel}
        </Text>
        <Text variant="footnote" tone="secondary">
          {`${photos.length}/${MAX_PHOTOS}`}
        </Text>
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerClassName="gap-3 px-4 pt-2"
      >
        {photos.map((photo, index) => (
          <PhotoTile
            key={photo.key}
            photo={photo}
            index={index}
            total={photos.length}
            disabled={disabled}
            onRemove={onRemove}
            onSetCover={onSetCover}
            onMove={onMove}
            onRetry={onRetry}
          />
        ))}
        {full ? null : (
          <PressableScale
            onPress={onAdd}
            disabled={disabled}
            haptic="light"
            accessibilityRole="button"
            accessibilityLabel={sellCopy.addPhotos}
            testID="add-photos"
            className="h-24 w-24 items-center justify-center gap-1 rounded-lg border-[1.5px] border-dashed border-border bg-surface hover:bg-fill"
          >
            <Icon name="plus" size={24} color="tint" />
            <Text variant="footnote" tone="tint" weight="semibold">
              {sellCopy.addPhotos}
            </Text>
          </PressableScale>
        )}
      </ScrollView>
      <Text variant="footnote" tone="secondary" className="px-4">
        {sellCopy.photoHint(photos.length, MAX_PHOTOS)}
      </Text>
    </View>
  );
}
