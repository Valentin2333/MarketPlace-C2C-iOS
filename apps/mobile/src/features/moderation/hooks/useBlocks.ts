import {
  type BlockTarget,
  useBlockedUsers as useBlockedUsersQuery,
  useBlockUser as useBlockMutation,
  useUnblockUser as useUnblockMutation,
} from "@marketplace/api-client/query";
import type { BlockedUser } from "@marketplace/shared/planned";
import { useCallback, useMemo } from "react";
import { describeApiError, useFeatureFlags } from "@/data";
import { useRequireAuth, useSession } from "@/features/session";
import { haptics } from "@/platform/haptics";
import { confirm, showToast } from "@/ui";
import { moderationCopy } from "../model/copy";
import { useIsOnline } from "./useIsOnline";

const copy = moderationCopy.block;

export function useBlockingEnabled(): boolean {
  return useFeatureFlags().userBlocking;
}

export function useBlockedUsers() {
  const enabled = useBlockingEnabled();
  const { status } = useSession();
  return useBlockedUsersQuery({ enabled: enabled && status === "signedIn" });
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
  const enabled = useBlockingEnabled();
  const online = useIsOnline();
  const requireAuth = useRequireAuth();
  const { user } = useSession();
  const blocked = useBlockedUsers();

  const blockMutation = useBlockMutation();
  const unblockMutation = useUnblockMutation();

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
