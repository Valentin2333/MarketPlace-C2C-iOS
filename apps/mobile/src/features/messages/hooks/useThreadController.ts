import { hasErrorCode, isApiError } from "@marketplace/api-client";
import {
  createClientMessageId,
  discardFailedMessage,
  type ThreadMessage,
  useMarkThreadRead,
  useSendMessage,
} from "@marketplace/api-client/query";
import { ERROR_CODES } from "@marketplace/shared";
import { useQueryClient } from "@tanstack/react-query";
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
import { useThreadMessages } from "./useThreadMessages";

export interface ThreadControllerOptions {
  listingId: string;
  otherId: string;
  onRestoreDraft?: (body: string) => void;
}

const ignoreRealtimeRead = (): void => undefined;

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

  const query = useThreadMessages(listingId, otherId, {
    enabled: signedIn,
    refetchInterval: polling && visible ? THREAD_POLL_MS : false,
  });

  const { mutate: markThreadRead } = useMarkThreadRead();

  const setRealtimeContext = useSetRealtimeContext();
  useEffect(() => {
    if (!visible) return;
    setRealtimeContext({
      focusedThread: { listingId, otherId },
      onMarkThreadRead: ignoreRealtimeRead,
    });
    return () =>
      setRealtimeContext({ focusedThread: null, onMarkThreadRead: undefined });
  }, [visible, listingId, otherId, setRealtimeContext]);

  const incomingId = latestIncomingId(query.data, otherId);
  const markedFor = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    if (!visible || !signedIn || incomingId === null) return;
    if (markedFor.current === incomingId) return;
    markedFor.current = incomingId;
    markThreadRead({ listingId, otherId });
  }, [visible, signedIn, incomingId, listingId, otherId, markThreadRead]);

  const blockedIds = useBlockedUserIds();
  const [blockedByServer, setBlockedByServer] = useState(false);
  const blockedByMe = blockedIds.has(otherId);
  const wasBlockedByMe = useRef(blockedByMe);
  useEffect(() => {
    if (wasBlockedByMe.current && !blockedByMe) setBlockedByServer(false);
    wasBlockedByMe.current = blockedByMe;
  }, [blockedByMe]);
  const blocked = blockedByMe || blockedByServer;

  const { mutate: sendMutate } = useSendMessage();
  const send = useCallback(
    (body: string, clientId?: string) => {
      const trimmed = body.trim();
      if (trimmed.length === 0) return;
      haptics.impact("light");
      const id = clientId ?? createClientMessageId();
      sendMutate(
        { listingId, otherId, body: trimmed, clientId: id },
        {
          onSuccess: () => haptics.notify("success"),
          onError: (error) => {
            haptics.notify("error");
            if (hasErrorCode(error, ERROR_CODES.USER_BLOCKED)) {
              setBlockedByServer(true);
              discardFailedMessage(client, {
                listingId,
                otherId,
                clientId: id,
              });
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
    [sendMutate, client, listingId, otherId, onRestoreDraft],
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
    blockedByMe,
    reconnecting,
    polling,
  };
}
