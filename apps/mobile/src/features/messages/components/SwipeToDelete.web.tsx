import type { ReactNode } from "react";

export type SwipeToDeleteProps = {
  children: ReactNode;
  disabled?: boolean;
  onDelete: () => void;
};

export function SwipeToDelete({ children }: SwipeToDeleteProps) {
  return <>{children}</>;
}
