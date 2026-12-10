import { memo } from "react";
import { HeartButton } from "@/ui";
import { favoritesCopy } from "../model/copy";

export type FavoriteHeartProps = {
  favorited: boolean;
  onToggle: (next: boolean) => void;
  title?: string;
  variant?: "glass" | "plain";
};

function FavoriteHeartView({
  favorited,
  onToggle,
  title,
  variant = "glass",
}: FavoriteHeartProps) {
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

export const FavoriteHeart = memo(FavoriteHeartView);
