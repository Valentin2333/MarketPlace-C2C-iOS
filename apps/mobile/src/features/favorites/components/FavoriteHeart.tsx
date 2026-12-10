import { useCallback } from "react";
import { HeartButton } from "@/ui";
import {
  type FavoriteToggleOptions,
  useFavoriteToggle,
} from "../hooks/useFavorite";
import { favoritesCopy } from "../model/copy";

export type FavoriteHeartProps = FavoriteToggleOptions & {
  listingId: string;
  title?: string;
  variant?: "glass" | "plain";
};

export function FavoriteHeart({
  listingId,
  title,
  variant = "glass",
  ...options
}: FavoriteHeartProps) {
  const { favorited, toggle } = useFavoriteToggle(listingId, options);
  const onToggle = useCallback(
    (next: boolean) => {
      toggle(next);
    },
    [toggle],
  );
  return (
    <HeartButton
      favorited={favorited}
      onToggle={onToggle}
      variant={variant}
      addLabel={
        title ? `${favoritesCopy.favorite}, ${title}` : favoritesCopy.favorite
      }
      removeLabel={
        title
          ? `${favoritesCopy.unfavorite}, ${title}`
          : favoritesCopy.unfavorite
      }
    />
  );
}
