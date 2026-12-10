import {
  conversationsOptions,
  queryKeys,
  summarizeUnread,
  unreadOptions,
  useApiClient,
} from "@marketplace/api-client/query";
import { skipToken, useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { useSession } from "@/features/session";
import { blockedIdsFrom } from "../model/blocks";
import { LIST_POLL_MS, useRealtimeFallback } from "./useEnvironment";

export function useUnreadSummary() {
  const api = useApiClient();
  const { status } = useSession();
  const signedIn = status === "signedIn";
  const { polling } = useRealtimeFallback(signedIn);
  return useQuery({
    ...unreadOptions(api),
    enabled: signedIn,
    select: summarizeUnread,
    refetchInterval: polling ? LIST_POLL_MS : false,
  });
}

export function useInboxBadgeCount(): number {
  const { status } = useSession();
  const unread = useUnreadSummary();
  if (status !== "signedIn") return 0;
  return unread.data?.threads ?? 0;
}

export function useConversationList(options: { focused: boolean }) {
  const api = useApiClient();
  const { status } = useSession();
  const signedIn = status === "signedIn";
  const { polling } = useRealtimeFallback(signedIn);
  return useQuery({
    ...conversationsOptions(api),
    enabled: signedIn,
    refetchInterval: polling && options.focused ? LIST_POLL_MS : false,
  });
}

export function useBlockedUserIds(): ReadonlySet<string> {
  const { data } = useQuery<unknown>({
    queryKey: queryKeys.blocks(),
    queryFn: skipToken,
  });
  return useMemo(() => blockedIdsFrom(data), [data]);
}
