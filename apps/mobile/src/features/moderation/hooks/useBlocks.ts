import { queryKeys, STALE_TIMES } from "@marketplace/api-client/query";
import type { BlockedUser } from "@marketplace/shared/planned";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useMemo } from "react";
import { describeApiError, useFeatureFlags } from "@/data";
import { useRequireAuth, useSession } from "@/features/session";
import { haptics } from "@/platform/haptics";
import { confirm, showToast } from "@/ui";
import {
  type BlockTarget,
  hideBlockedUser,
  refreshAfterBlockChange,
  showUnblockedUser,
} from "../model/blockCache";
import { moderationCopy } from "../model/copy";
import { useIsOnline } from "./useIsOnline";
import { usePlannedApi } from "./usePlannedApi";

const copy = moderationCopy.block;

export function useBlockingEnabled(): boolean {
  return useFeatureFlags().userBlocking;
}

export function useBlockedUsers() {
  const api = usePlannedApi();
  const enabled = useBlockingEnabled();
  const { status } = useSession();
  return useQuery({
    queryKey: queryKeys.blocks(),
    queryFn: ({ signal }) => api.blocks.list(signal),
    staleTime: STALE_TIMES.blocks,
    enabled: enabled && status === "signedIn",
  });
}

export interface BlockOptions {
  confirm?: boolean;
}

export interface BlockUserActions {
  enabled: boolean;
  pending: boolean;
  isBlocked: (userId: string) => boolean;
  block: (target: BlockTarget, options?: BlockOptions) => Promise<boolean>;
  unblock: (target: BlockTarget, options?: BlockOptions) => Promise<boolean>;
}

function displayName(target: BlockTarget): string {
  return target.name?.trim() || copy.someone;
}

function failureMessage(error: unknown): string {
  return describeApiError(error).serverMessage ?? copy.failed;
}

export function useBlockUser(): BlockUserActions {
  const api = usePlannedApi();
  const client = useQueryClient();
  const enabled = useBlockingEnabled();
  const online = useIsOnline();
  const requireAuth = useRequireAuth();
  const { user } = useSession();
  const blocked = useBlockedUsers();

  const blockMutation = useMutation({
    mutationFn: (target: BlockTarget) => api.blocks.block(target.id),
    onSuccess: async (_data, target) => {
      hideBlockedUser(client, target);
      await refreshAfterBlockChange(client, target.id);
    },
  });

  const unblockMutation = useMutation({
    mutationFn: (target: BlockTarget) => api.blocks.unblock(target.id),
    onSuccess: async (_data, target) => {
      showUnblockedUser(client, target.id);
      await refreshAfterBlockChange(client, target.id);
    },
  });

  const blockedIds = useMemo(
    () => new Set((blocked.data ?? []).map((entry: BlockedUser) => entry.id)),
    [blocked.data],
  );

  const isBlocked = useCallback(
    (userId: string) => blockedIds.has(userId),
    [blockedIds],
  );

  const block = useCallback(
    async (target: BlockTarget, options: BlockOptions = {}) => {
      if (!enabled || target.id === user?.id) return false;
      if (!(await requireAuth())) return false;
      if (!online) {
        showToast({ message: moderationCopy.offline.action, tone: "danger" });
        return false;
      }
      const name = displayName(target);
      if (options.confirm !== false) {
        const confirmed = await confirm({
          title: copy.confirmTitle(name),
          message: copy.confirmBody,
          confirmLabel: copy.block,
          destructive: true,
        });
        if (!confirmed) return false;
      }
      try {
        await blockMutation.mutateAsync(target);
        haptics.notify("success");
        showToast({ message: copy.blocked(name), tone: "success" });
        return true;
      } catch (error) {
        haptics.notify("error");
        showToast({ message: failureMessage(error), tone: "danger" });
        return false;
      }
    },
    [enabled, user?.id, requireAuth, online, blockMutation],
  );

  const unblock = useCallback(
    async (target: BlockTarget, options: BlockOptions = {}) => {
      if (!enabled) return false;
      if (!(await requireAuth())) return false;
      if (!online) {
        showToast({ message: moderationCopy.offline.action, tone: "danger" });
        return false;
      }
      const name = displayName(target);
      if (options.confirm === true) {
        const confirmed = await confirm({
          title: copy.unblockTitle(name),
          message: copy.unblockBody,
          confirmLabel: copy.unblock,
        });
        if (!confirmed) return false;
      }
      try {
        await unblockMutation.mutateAsync(target);
        showToast({ message: copy.unblocked(name), tone: "success" });
        return true;
      } catch (error) {
        showToast({ message: failureMessage(error), tone: "danger" });
        return false;
      }
    },
    [enabled, requireAuth, online, unblockMutation],
  );

  return {
    enabled,
    pending: blockMutation.isPending || unblockMutation.isPending,
    isBlocked,
    block,
    unblock,
  };
}
