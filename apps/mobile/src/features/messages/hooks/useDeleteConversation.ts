import { queryKeys, useDeleteChat } from "@marketplace/api-client/query";
import { useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { describeApiError } from "@/data";
import { haptics } from "@/platform/haptics";
import { confirm, showToast } from "@/ui";
import { copy, deleteConfirmMessage } from "../copy";
import { olderMessagesKey } from "./useThreadMessages";

export function useDeleteConversation() {
  const client = useQueryClient();
  const { mutateAsync, isPending } = useDeleteChat();
  const remove = useCallback(
    async (input: {
      listingId: string;
      otherId: string;
      name: string | null;
    }): Promise<boolean> => {
      const confirmed = await confirm({
        title: copy.deleteChat,
        message: deleteConfirmMessage(input.name),
        confirmLabel: copy.deleteConfirmLabel,
        destructive: true,
      });
      if (!confirmed) return false;
      try {
        await mutateAsync({
          listingId: input.listingId,
          otherId: input.otherId,
        });
        client.removeQueries({
          queryKey: queryKeys.messages.thread(input.listingId, input.otherId),
        });
        client.removeQueries({
          queryKey: olderMessagesKey(input.listingId, input.otherId),
        });
        haptics.notify("success");
        showToast({ message: copy.chatDeleted, tone: "success" });
        return true;
      } catch (error) {
        haptics.notify("error");
        showToast({
          message: describeApiError(error).serverMessage ?? copy.deleteFailed,
          tone: "danger",
        });
        return false;
      }
    },
    [client, mutateAsync],
  );
  return { remove, deleting: isPending };
}
