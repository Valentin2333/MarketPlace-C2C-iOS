import type { ReactNode } from "react";
import { ScreenScroll } from "./Screen";
import { Text } from "./Text";

export type PlaceholderScreenProps = {
  description: string;
  children?: ReactNode;
};

export function PlaceholderScreen({
  description,
  children,
}: PlaceholderScreenProps) {
  return (
    <ScreenScroll padded contentContainerClassName="gap-4">
      <Text tone="secondary">{description}</Text>
      {children}
    </ScreenScroll>
  );
}
