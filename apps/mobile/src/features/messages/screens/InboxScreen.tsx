import type { Conversation } from "@marketplace/shared";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { FlatList, type ListRenderItem, View } from "react-native";
import { reportUserHref, useBlockUser } from "@/features/moderation";
import { REGISTER_PATH, useRequireAuth, useSession } from "@/features/session";
import {
  deviceLocale,
  EmptyState,
  PullToRefresh,
  QueryState,
  useBottomBarClearance,
} from "@/ui";
import { ConversationRow } from "../components/ConversationRow";
import {
  InboxSkeleton,
  ReconnectingIndicator,
} from "../components/ThreadParts";
import { copy } from "../copy";
import { useDeleteConversation } from "../hooks/useDeleteConversation";
import { useNow } from "../hooks/useDevice";
import { useIsOnline, useRealtimeFallback } from "../hooks/useEnvironment";
import { useConversationList } from "../hooks/useInboxQueries";
import {
  browseHref,
  listingHref,
  profileHref,
  threadHref,
} from "../model/links";

function conversationKey(conversation: Conversation): string {
  return `${conversation.listingId}:${conversation.otherId}`;
}

function Separator() {
  return <View className="ml-[84px] h-px bg-separator" />;
}

function GuestInbox() {
  const requireAuth = useRequireAuth();
  const router = useRouter();
  return (
    <EmptyState
      testID="inbox-guest"
      icon="chat"
      title={copy.guestTitle}
      body={copy.guestBody}
      action={{
        label: copy.logIn,
        onPress: () => {
          void requireAuth({ returnTo: "/messages" });
        },
      }}
      secondaryAction={{
        label: copy.createAccount,
        onPress: () => router.push(REGISTER_PATH),
      }}
    />
  );
}

function SignedInInbox() {
  const bottomBarClearance = useBottomBarClearance();
  const router = useRouter();
  const [focused, setFocused] = useState(false);
  const query = useConversationList({ focused });
  const online = useIsOnline();
  const { reconnecting } = useRealtimeFallback(true);
  const { remove } = useDeleteConversation();
  const now = useNow();
  const locale = deviceLocale();
  const { refetch } = query;
  const firstFocus = useRef(true);

  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      if (firstFocus.current) firstFocus.current = false;
      else void refetch();
      return () => setFocused(false);
    }, [refetch]),
  );

  const onOpen = useCallback(
    (conversation: Conversation) =>
      router.push(threadHref(conversation.listingId, conversation.otherId)),
    [router],
  );
  const onDelete = useCallback(
    (conversation: Conversation) => {
      void remove({
        listingId: conversation.listingId,
        otherId: conversation.otherId,
        name: conversation.other?.name ?? null,
      });
    },
    [remove],
  );
  const onViewListing = useCallback(
    (conversation: Conversation) =>
      router.push(listingHref(conversation.listingId)),
    [router],
  );
  const onViewProfile = useCallback(
    (conversation: Conversation) =>
      router.push(profileHref(conversation.otherId)),
    [router],
  );
  const onReportUser = useCallback(
    (conversation: Conversation) =>
      router.push(reportUserHref(conversation.otherId)),
    [router],
  );

  const {
    enabled: blockingEnabled,
    isBlocked,
    block,
    unblock,
  } = useBlockUser();
  const onToggleBlock = useCallback(
    (conversation: Conversation) => {
      const target = {
        id: conversation.otherId,
        name: conversation.other?.name ?? null,
        avatarUrl: conversation.other?.avatarUrl ?? null,
      };
      if (isBlocked(conversation.otherId)) {
        void unblock(target, { confirm: true });
      } else {
        void block(target);
      }
    },
    [isBlocked, block, unblock],
  );

  const renderItem = useCallback<ListRenderItem<Conversation>>(
    ({ item }) => (
      <ConversationRow
        conversation={item}
        now={now}
        locale={locale}
        actionsDisabled={!online}
        onOpen={onOpen}
        onDelete={onDelete}
        onViewListing={onViewListing}
        onViewProfile={onViewProfile}
        onReportUser={onReportUser}
        blocked={isBlocked(item.otherId)}
        onToggleBlock={blockingEnabled ? onToggleBlock : undefined}
      />
    ),
    [
      now,
      locale,
      online,
      onOpen,
      onDelete,
      onViewListing,
      onViewProfile,
      onReportUser,
      blockingEnabled,
      isBlocked,
      onToggleBlock,
    ],
  );

  return (
    <View className="flex-1 bg-bg" testID="inbox-screen">
      {reconnecting ? <ReconnectingIndicator /> : null}
      <QueryState
        query={query}
        offline={!online}
        isEmpty={(conversations) => conversations.length === 0}
        loading={<InboxSkeleton />}
        empty={{
          icon: "chat",
          title: copy.emptyTitle,
          body: copy.emptyBody,
          action: {
            label: copy.browse,
            onPress: () => router.navigate(browseHref),
          },
        }}
      >
        {(conversations) => (
          <FlatList
            testID="inbox-list"
            data={conversations}
            keyExtractor={conversationKey}
            renderItem={renderItem}
            ItemSeparatorComponent={Separator}
            contentInsetAdjustmentBehavior="automatic"
            automaticallyAdjustsScrollIndicatorInsets
            refreshControl={<PullToRefresh onRefresh={() => refetch()} />}
            className="flex-1 bg-bg"
            contentContainerStyle={{ paddingBottom: bottomBarClearance }}
          />
        )}
      </QueryState>
    </View>
  );
}

export function InboxScreen() {
  const { status } = useSession();
  if (status === "restoring") return <InboxSkeleton />;
  if (status !== "signedIn") return <GuestInbox />;
  return <SignedInInbox />;
}
