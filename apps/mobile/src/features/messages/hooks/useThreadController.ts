import { hasErrorCode, isApiError } from "@marketplace/api-client";
import {
  createClientMessageId,
  discardFailedMessage,
  type ThreadMessage,
  threadOptions,
  useApiClient,
  useMarkThreadRead,
  useSendMessage,
} from "@marketplace/api-client/query";
import { ERROR_CODES } from "@marketplace/shared";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { useSetRealtimeContext } from "@/data";
import { useSession } from "@/features/session";
import { haptics } from "@/platform/haptics";
import { showToast } from "@/ui";
import { copy } from "../copy";
import { latestIncomingId } from "../model/threadItems";
import {
  THREAD_POLL_MS,
  useAppActive,
  useRealtimeFallback,
} from "./useEnvironment";
import { useBlockedUserIds } from "./useInboxQueries";

export interface ThreadControllerOptions {
  listingId: string;
  otherId: string;
  onRestoreDraft?: (body: string) => void;
}

function rejectedMessage(error: unknown): string {
  if (isApiError(error) && error.message.trim().length > 0) {
    return error.message;
  }
  return copy.contentRejected;
}

export function useThreadController({
  listingId,
  otherId,
  onRestoreDraft,
}: ThreadControllerOptions) {
  const api = useApiClient();
  const client = useQueryClient();
  const { status } = useSession();
  const signedIn = status === "signedIn";
  const { polling, reconnecting } = useRealtimeFallback(signedIn);
  const [focused, setFocused] = useState(false);
  const active = useAppActive();
  const visible = focused && active;

  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, []),
  );

  const base = threadOptions(api, listingId, otherId);
  const query = useQuery({
    ...base,
    enabled: signedIn && base.enabled !== false,
    refetchInterval: polling && visible ? THREAD_POLL_MS : false,
  });

  const { mutate: markThreadRead } = useMarkThreadRead();

  const setRealtimeContext = useSetRealtimeContext();
  useEffect(() => {
    if (!visible) return;
    setRealtimeContext({
      focusedThread: { listingId, otherId },
      onMarkThreadRead: (thread) => markThreadRead(thread),
    });
    return () =>
      setRealtimeContext({ focusedThread: null, onMarkThreadRead: undefined });
  }, [visible, listingId, otherId, setRealtimeContext, markThreadRead]);

  const incomingId = latestIncomingId(query.data, otherId);
  const markedFor = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    if (!visible || !signedIn || query.data === undefined) return;
    if (markedFor.current === incomingId) return;
    markedFor.current = incomingId;
    markThreadRead({ listingId, otherId });
  }, [
    visible,
    signedIn,
    query.data,
    incomingId,
    listingId,
    otherId,
    markThreadRead,
  ]);

  const blockedIds = useBlockedUserIds();
  const [blockedByServer, setBlockedByServer] = useState(false);
  const blocked = blockedIds.has(otherId) || blockedByServer;

  const { mutate: sendMutate } = useSendMessage();
  const send = useCallback(
    (body: string, clientId?: string) => {
      const trimmed = body.trim();
      if (trimmed.length === 0) return;
      haptics.impact("light");
      sendMutate(
        {
          listingId,
          otherId,
          body: trimmed,
          clientId: clientId ?? createClientMessageId(),
        },
        {
          onSuccess: () => haptics.notify("success"),
          onError: (error) => {
            haptics.notify("error");
            if (hasErrorCode(error, ERROR_CODES.USER_BLOCKED)) {
              setBlockedByServer(true);
              return;
            }
            if (hasErrorCode(error, ERROR_CODES.CONTENT_REJECTED)) {
              onRestoreDraft?.(trimmed);
              showToast({ message: rejectedMessage(error), tone: "danger" });
            }
          },
        },
      );
    },
    [sendMutate, listingId, otherId, onRestoreDraft],
  );

  const retry = useCallback(
    (message: ThreadMessage) => {
      if (!message.clientId) return;
      send(message.body, message.clientId);
    },
    [send],
  );

  const discard = useCallback(
    (message: ThreadMessage) => {
      if (!message.clientId) return;
      discardFailedMessage(client, {
        listingId,
        otherId,
        clientId: message.clientId,
      });
    },
    [client, listingId, otherId],
  );

  return {
    query,
    send,
    retry,
    discard,
    blocked,
    reconnecting,
    polling,
  };
}
