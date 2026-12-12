export type HeartButtonProps = {
  favorited: boolean;
  onToggle: (next: boolean) => void;
  addLabel?: string;
  removeLabel?: string;
  disabled?: boolean;
  variant?: "glass" | "plain";
};

export const heartClass = {
  base: "h-8 w-8 items-center justify-center rounded-full",
  glass: "border border-separator bg-glass shadow-sm",
} as const;
