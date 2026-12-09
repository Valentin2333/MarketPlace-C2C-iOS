import { useState } from "react";
import { RefreshControl, type RefreshControlProps } from "react-native";
import { haptics } from "@/platform/haptics";
import { useColorTokens } from "@/theme";

export function useRefresh(refresh: () => unknown): {
  refreshing: boolean;
  onRefresh: () => void;
} {
  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = () => {
    haptics.impact("light");
    setRefreshing(true);
    Promise.resolve()
      .then(refresh)
      .catch(() => undefined)
      .finally(() => setRefreshing(false));
  };
  return { refreshing, onRefresh };
}

export type PullToRefreshProps = Omit<
  RefreshControlProps,
  "refreshing" | "onRefresh"
> & {
  onRefresh: () => unknown;
};

export function PullToRefresh({ onRefresh, ...props }: PullToRefreshProps) {
  const tokens = useColorTokens();
  const state = useRefresh(onRefresh);
  return (
    <RefreshControl
      {...props}
      refreshing={state.refreshing}
      onRefresh={state.onRefresh}
      tintColor={tokens.labelSecondary}
      colors={[tokens.tint]}
      progressBackgroundColor={tokens.elevated}
    />
  );
}
