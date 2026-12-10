import { isHttpStatus } from "@marketplace/api-client";
import {
  queryKeys,
  useListing,
  usePublicUser,
} from "@marketplace/api-client/query";
import type { Conversation } from "@marketplace/shared";
import { useQueryClient } from "@tanstack/react-query";
import { Stack, useRouter } from "expo-router";
import { useHeaderHeight } from "expo-router/react-navigation";
import {
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  FlatList,
  KeyboardAvoidingView,
  type ListRenderItem,
  Platform,
  Pressable,
  View,
} from "react-native";
import {
  reportMessageHref,
  reportUserHref,
  useBlockUser,
  useMessageReportsEnabled,
} from "@/features/moderation";
import { useRequireAuth, useSession } from "@/features/session";
import { clipboard } from "@/platform/clipboard";
import {
  Avatar,
  Banner,
  deviceLocale,
  EmptyState,
  ErrorState,
  type MenuAction,
  MoreButton,
  OfflineBanner,
  QueryState,
  showActionMenu,
  showToast,
  Text,
} from "@/ui";
import { ChatBubble } from "../components/ChatBubble";
import { Composer } from "../components/Composer";
import {
  DaySeparator,
  ListingContextCard,
  OlderMessagesFooter,
  ReconnectingIndicator,
  ThreadSkeleton,
} from "../components/ThreadParts";
import { copy } from "../copy";
import { useDeleteConversation } from "../hooks/useDeleteConversation";
import {
  useKeyboardVisible,
  useNow,
  useReduceMotion,
} from "../hooks/useDevice";
import { useIsOnline } from "../hooks/useEnvironment";
import { useThreadController } from "../hooks/useThreadController";
import { formatClockTime, formatPrice } from "../model/format";
import { inboxHref, listingHref, profileHref } from "../model/links";
import {
  isValidThread,
  type ThreadRouteParams,
  threadRouteParams,
} from "../model/params";
import {
  buildThreadItems,
  type ThreadItem,
  type ThreadMessageItem,
} from "../model/threadItems";

function itemKey(item: ThreadItem): string {
  return item.key;
}

function useCachedConversation(
  listingId: string,
  otherId: string,
): Conversation | undefined {
  const client = useQueryClient();
  return client
    .getQueryData<Conversation[]>(queryKeys.messages.conversations())
    ?.find((row) => row.listingId === listingId && row.otherId === otherId);
}

function HeaderTitle({
  name,
  avatarUrl,
  onPress,
}: {
  name: string;
  avatarUrl: string | null;
  onPress?: () => void;
}) {
  return (
    <View className="max-w-[240px] flex-row items-center gap-2">
      <Avatar name={name} uri={avatarUrl} size="small" decorative />
      <Pressable
        accessibilityRole={onPress ? "link" : "header"}
        accessibilityLabel={name}
        accessibilityHint={onPress ? copy.viewProfile : undefined}
        disabled={!onPress}
        onPress={onPress}
        hitSlop={8}
        className="shrink rounded-sm web:outline-none web:focus-visible:ring-2 web:focus-visible:ring-tint"
      >
        <Text variant="headline" numberOfLines={1}>
          {name}
        </Text>
      </Pressable>
    </View>
  );
}

function ThreadView({ listingId, otherId }: ThreadRouteParams) {
  const router = useRouter();
  const { user } = useSession();
  const meId = user?.id ?? null;
  const online = useIsOnline();
  const reduceMotion = useReduceMotion();
  const keyboardVisible = useKeyboardVisible();
  const headerHeight = useHeaderHeight();
  const now = useNow();
  const locale = deviceLocale();
  const listRef = useRef<FlatList<ThreadItem>>(null);
  const [draft, setDraft] = useState("");

  const cached = useCachedConversation(listingId, otherId);
  const listing = useListing(listingId);
  const other = usePublicUser(otherId);
  const controller = useThreadController({
    listingId,
    otherId,
    onRestoreDraft: setDraft,
  });
  const { remove } = useDeleteConversation();

  const otherName = other.data?.name || cached?.other?.name || copy.unknownUser;
  const otherAvatar = other.data?.avatarUrl ?? cached?.other?.avatarUrl ?? null;
  const listingGone =
    isHttpStatus(listing.error, 404) ||
    (cached !== undefined && cached.listing === null && !listing.data);
  const userGone = isHttpStatus(other.error, 404);
  const listingTitle =
    listing.data?.title ?? cached?.listing?.title ?? copy.listingUnavailable;
  const listingImage =
    listing.data?.images[0]?.url ?? cached?.listing?.imageUrl ?? null;
  const priceText = listing.data
    ? formatPrice(listing.data.price, locale)
    : null;

  const composerDisabledReason = controller.blocked
    ? copy.cantMessage
    : listingGone
      ? copy.listingGone
      : userGone
        ? copy.userGone
        : null;

  const items = useMemo(
    () => buildThreadItems(controller.query.data ?? [], meId, now, locale),
    [controller.query.data, meId, now, locale],
  );

  const scrollToLatest = useCallback(() => {
    listRef.current?.scrollToOffset({ offset: 0, animated: !reduceMotion });
  }, [reduceMotion]);

  const threadReady = controller.query.status === "success";
  const onSend = useCallback(() => {
    if (composerDisabledReason || !threadReady) return;
    controller.send(draft);
    setDraft("");
    scrollToLatest();
  }, [composerDisabledReason, threadReady, controller, draft, scrollToLatest]);

  const onDeleteChat = useCallback(async () => {
    const deleted = await remove({ listingId, otherId, name: otherName });
    if (deleted) router.replace(inboxHref);
  }, [remove, listingId, otherId, otherName, router]);

  const openListing = useCallback(
    () => router.push(listingHref(listingId)),
    [router, listingId],
  );
  const openProfile = useCallback(
    () => router.push(profileHref(otherId)),
    [router, otherId],
  );

  const {
    enabled: blockingEnabled,
    pending: blockPending,
    block,
    unblock,
  } = useBlockUser();
  const blockedByMe = controller.blockedByMe;
  const blockTarget = useMemo(
    () => ({
      id: otherId,
      name: other.data?.name ?? cached?.other?.name ?? null,
      avatarUrl: otherAvatar,
    }),
    [otherId, other.data?.name, cached?.other?.name, otherAvatar],
  );
  const messageReports = useMessageReportsEnabled();

  const headerActions = useMemo<MenuAction[]>(() => {
    const list: MenuAction[] = [];
    if (!listingGone) {
      list.push({
        key: "listing",
        label: copy.viewListing,
        icon: "tag",
        onPress: openListing,
      });
    }
    if (!userGone) {
      list.push(
        {
          key: "profile",
          label: copy.viewProfile,
          icon: "person",
          onPress: openProfile,
        },
        {
          key: "report",
          label: copy.reportUser,
          icon: "flag",
          onPress: () => router.push(reportUserHref(otherId)),
        },
      );
      if (blockingEnabled) {
        list.push(
          blockedByMe
            ? {
                key: "unblock",
                label: copy.unblock,
                icon: "block",
                disabled: blockPending,
                onPress: () => {
                  void unblock(blockTarget, { confirm: true });
                },
              }
            : {
                key: "block",
                label: copy.blockUser,
                icon: "block",
                destructive: true,
                disabled: blockPending,
                onPress: () => {
                  void block(blockTarget);
                },
              },
        );
      }
    }
    list.push({
      key: "delete",
      label: copy.deleteChat,
      icon: "trash",
      destructive: true,
      disabled: !online,
      onPress: () => void onDeleteChat(),
    });
    return list;
  }, [
    listingGone,
    userGone,
    online,
    openListing,
    openProfile,
    onDeleteChat,
    router,
    otherId,
    blockingEnabled,
    blockPending,
    block,
    unblock,
    blockedByMe,
    blockTarget,
  ]);

  const { retry, discard } = controller;
  const onPressFailed = useCallback(
    (item: ThreadMessageItem) =>
      showActionMenu({
        title: copy.notDelivered,
        actions: [
          {
            key: "retry",
            label: copy.retry,
            icon: "refresh",
            onPress: () => retry(item.message),
          },
          {
            key: "delete",
            label: copy.delete,
            icon: "trash",
            destructive: true,
            onPress: () => discard(item.message),
          },
        ],
      }),
    [retry, discard],
  );

  const actionsFor = useCallback(
    (item: ThreadMessageItem): MenuAction[] => {
      const list: MenuAction[] = [];
      if (clipboard.available) {
        list.push({
          key: "copy",
          label: copy.copy,
          onPress: () => {
            void clipboard.copy(item.message.body).then((copied) => {
              if (copied) showToast({ message: copy.copied });
            });
          },
        });
      }
      if (item.status === "failed") {
        list.push(
          {
            key: "retry",
            label: copy.retry,
            icon: "refresh",
            onPress: () => retry(item.message),
          },
          {
            key: "delete",
            label: copy.delete,
            icon: "trash",
            destructive: true,
            onPress: () => discard(item.message),
          },
        );
      }
      if (messageReports && !item.mine && item.message.status === undefined) {
        list.push({
          key: "report",
          label: copy.reportMessage,
          icon: "flag",
          destructive: true,
          onPress: () =>
            router.push(
              reportMessageHref(item.message.id, { listingId, otherId }),
            ),
        });
      }
      return list;
    },
    [retry, discard, router, listingId, otherId, messageReports],
  );

  const renderItem = useCallback<ListRenderItem<ThreadItem>>(
    ({ item }) =>
      item.kind === "day" ? (
        <DaySeparator label={item.label} />
      ) : (
        <ChatBubble
          item={item}
          senderName={otherName}
          time={formatClockTime(item.message.created_at, locale)}
          actions={actionsFor(item)}
          onPressFailed={onPressFailed}
        />
      ),
    [otherName, locale, actionsFor, onPressFailed],
  );

  return (
    <KeyboardAvoidingView
      testID="thread-screen"
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      keyboardVerticalOffset={headerHeight}
      className="flex-1 bg-bg"
    >
      <Stack.Screen
        options={{
          headerLargeTitle: false,
          title: otherName,
          headerTitle: () => (
            <HeaderTitle
              name={otherName}
              avatarUrl={otherAvatar}
              onPress={userGone ? undefined : openProfile}
            />
          ),
          headerRight: () => (
            <MoreButton
              actions={headerActions}
              title={otherName}
              accessibilityLabel={copy.conversationActions}
            />
          ),
        }}
      />
      <ListingContextCard
        title={listingTitle}
        priceText={priceText}
        imageUrl={listingImage}
        onPress={listingGone ? undefined : openListing}
      />
      {controller.reconnecting ? <ReconnectingIndicator /> : null}
      {composerDisabledReason ? (
        <Banner
          testID={controller.blocked ? "blocked-banner" : "thread-banner"}
          tone="warning"
          icon={controller.blocked ? "block" : "info"}
          message={composerDisabledReason}
          className="mx-4 mb-2"
        />
      ) : null}
      <View className="flex-1">
        <QueryState
          query={controller.query}
          offline={!online}
          offlineBanner={false}
          isEmpty={(messages) => messages.length === 0}
          loading={<ThreadSkeleton />}
          empty={{
            icon: "chat",
            title: copy.chatEmptyTitle,
            body: copy.chatEmptyBody,
          }}
        >
          {() => (
            <FlatList
              ref={listRef}
              testID="thread-list"
              inverted
              data={items}
              keyExtractor={itemKey}
              renderItem={renderItem}
              keyboardDismissMode="interactive"
              keyboardShouldPersistTaps="handled"
              maintainVisibleContentPosition={{ minIndexForVisible: 0 }}
              onEndReached={
                controller.query.olderFailed
                  ? undefined
                  : controller.query.loadOlder
              }
              onEndReachedThreshold={0.3}
              ListFooterComponent={
                <OlderMessagesFooter
                  loading={controller.query.loadingOlder}
                  failed={controller.query.olderFailed}
                  onRetry={controller.query.loadOlder}
                />
              }
              contentContainerClassName="pt-4 pb-2"
              className="flex-1"
            />
          )}
        </QueryState>
      </View>
      {!online ? <OfflineBanner className="mx-4 my-1" /> : null}
      <Composer
        value={draft}
        onChangeText={setDraft}
        onSend={onSend}
        disabled={composerDisabledReason !== null || !threadReady}
        disabledReason={composerDisabledReason}
        keyboardVisible={keyboardVisible}
      />
    </KeyboardAvoidingView>
  );
}

function GuestThread() {
  const requireAuth = useRequireAuth();
  return (
    <EmptyState
      testID="thread-guest"
      icon="lock"
      title={copy.guestTitle}
      body={copy.guestBody}
      action={{ label: copy.logIn, onPress: () => void requireAuth() }}
    />
  );
}

function PlainThreadState({ children }: { children: ReactNode }) {
  return (
    <View className="flex-1 bg-bg">
      <Stack.Screen
        options={{ headerLargeTitle: false, title: copy.chatTitle }}
      />
      {children}
    </View>
  );
}

export type ThreadScreenProps = { params: unknown };

export function ThreadScreen({ params }: ThreadScreenProps) {
  const router = useRouter();
  const { status, user } = useSession();
  const parsed = threadRouteParams.safeParse(params);
  const valid = parsed.success && isValidThread(parsed.data);
  const self = parsed.success && user?.id === parsed.data.otherId;

  useEffect(() => {
    if (status === "signedIn" && self) router.replace(inboxHref);
  }, [status, self, router]);

  if (!parsed.success || !valid) {
    return (
      <PlainThreadState>
        <ErrorState
          kind="not_found"
          copy={{
            not_found: {
              title: copy.chatNotFoundTitle,
              body: copy.chatNotFoundBody,
            },
          }}
        />
      </PlainThreadState>
    );
  }
  if (status === "restoring" || self) {
    return (
      <PlainThreadState>
        <ThreadSkeleton />
      </PlainThreadState>
    );
  }
  if (status !== "signedIn") {
    return (
      <PlainThreadState>
        <GuestThread />
      </PlainThreadState>
    );
  }
  return (
    <ThreadView
      listingId={parsed.data.listingId}
      otherId={parsed.data.otherId}
    />
  );
}
