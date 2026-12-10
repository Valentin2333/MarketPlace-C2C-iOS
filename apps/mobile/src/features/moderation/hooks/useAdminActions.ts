import {
  useDeleteListing,
  useDismissReports,
  useSetUserRole,
} from "@marketplace/api-client/query";
import { describeApiError } from "@/data";
import { haptics } from "@/platform/haptics";
import { confirm, showToast } from "@/ui";
import { moderationCopy } from "../model/copy";
import type { ReportKind } from "../model/routes";
import { useIsOnline } from "./useIsOnline";
import { useDismissMessageReport } from "./useMessageReports";

const copy = moderationCopy.admin;

const dismissMessages: Record<ReportKind, string> = {
  listing: copy.dismissListingConfirm,
  user: copy.dismissUserConfirm,
  message: copy.dismissMessageConfirm,
};

export interface BanTarget {
  id: string;
  label: string;
  banned: boolean;
}

function fail(error: unknown): false {
  haptics.notify("error");
  showToast({
    message: describeApiError(error).serverMessage ?? copy.actionFailed,
    tone: "danger",
  });
  return false;
}

export function useAdminActions() {
  const online = useIsOnline();
  const dismissReports = useDismissReports();
  const dismissMessage = useDismissMessageReport();
  const deleteListing = useDeleteListing();
  const setRole = useSetUserRole();

  const ensureOnline = () => {
    if (online) return true;
    showToast({ message: moderationCopy.offline.action, tone: "danger" });
    return false;
  };

  const dismiss = async (kind: ReportKind, id: string): Promise<boolean> => {
    if (!ensureOnline()) return false;
    const confirmed = await confirm({
      title: copy.dismiss,
      message: dismissMessages[kind],
      confirmLabel: copy.dismissShort,
      destructive: true,
    });
    if (!confirmed) return false;
    try {
      if (kind === "message") await dismissMessage.mutateAsync(id);
      else await dismissReports.mutateAsync({ kind, id });
      showToast({ message: copy.dismissed, tone: "success" });
      return true;
    } catch (error) {
      return fail(error);
    }
  };

  const removeListing = async (listingId: string): Promise<boolean> => {
    if (!ensureOnline()) return false;
    const confirmed = await confirm({
      title: copy.removeListingTitle,
      message: copy.removeListingConfirm,
      confirmLabel: copy.removeListing,
      destructive: true,
    });
    if (!confirmed) return false;
    try {
      await deleteListing.mutateAsync(listingId);
      showToast({ message: copy.listingRemoved, tone: "success" });
      return true;
    } catch (error) {
      return fail(error);
    }
  };

  const toggleBan = async (target: BanTarget): Promise<boolean> => {
    if (!ensureOnline()) return false;
    const ban = !target.banned;
    const confirmed = await confirm({
      title: ban ? copy.banTitle(target.label) : copy.unbanTitle(target.label),
      message: ban ? copy.banConfirm : copy.unbanConfirm,
      confirmLabel: ban ? copy.ban : copy.unban,
      destructive: ban,
    });
    if (!confirmed) return false;
    try {
      await setRole.mutateAsync({
        userId: target.id,
        role: ban ? "banned" : "user",
      });
      showToast({
        message: ban ? copy.banned(target.label) : copy.unbanned(target.label),
        tone: "success",
      });
      return true;
    } catch (error) {
      return fail(error);
    }
  };

  return {
    online,
    dismiss,
    removeListing,
    toggleBan,
    dismissing: dismissReports.isPending || dismissMessage.isPending,
    removing: deleteListing.isPending,
    banning: setRole.isPending,
    banningId: setRole.isPending ? setRole.variables?.userId : undefined,
  };
}
