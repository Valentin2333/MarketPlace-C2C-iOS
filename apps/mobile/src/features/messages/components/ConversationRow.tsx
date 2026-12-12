import type { Conversation } from "@marketplace/shared";
import { Image } from "expo-image";
import { memo, useMemo } from "react";
import { Pressable, View } from "react-native";
import {
  Badge,
  contextMenuProps,
  continuousCorners,
  formatCount,
  Icon,
  type MenuAction,
  MoreButton,
  Text,
} from "@/ui";
import { copy } from "../copy";
import { formatInboxTime, previewText } from "../model/format";
import { conversationRowLabel } from "../model/labels";
import { SwipeToDelete } from "./SwipeToDelete";

export type ConversationRowProps = {
  conversation: Conversation;
  now: Date;
  locale: string;
  actionsDisabled: boolean;
  onOpen: (conversation: Conversation) => void;
  onDelete: (conversation: Conversation) => void;
  onViewListing: (conversation: Conversation) => void;
  onViewProfile: (conversation: Conversation) => void;
  onReportUser: (conversation: Conversation) => void;
  blocked?: boolean;
  onToggleBlock?: (conversation: Conversation) => void;
};

const THUMB = 56;

function ConversationRowBase({
  conversation,
  now,
  locale,
  actionsDisabled,
  onOpen,
  onDelete,
  onViewListing,
  onViewProfile,
  onReportUser,
  blocked = false,
  onToggleBlock,
}: ConversationRowProps) {
  const name = conversation.other?.name || copy.unknownUser;
  const listingTitle = conversation.listing?.title || copy.listingUnavailable;
  const preview = previewText(conversation.lastBody, conversation.lastFromMe);
  const time = formatInboxTime(conversation.lastAt, now, locale);
  const unread = conversation.unread;
  const isUnread = unread > 0;
  const imageUrl = conversation.listing?.imageUrl ?? null;

  const actions = useMemo<MenuAction[]>(() => {
    const list: MenuAction[] = [];
    if (conversation.listing) {
      list.push({
        key: "listing",
        label: copy.viewListing,
        icon: "tag",
        onPress: () => onViewListing(conversation),
      });
    }
    if (conversation.other) {
      list.push(
        {
          key: "profile",
          label: copy.viewProfile,
          icon: "person",
          onPress: () => onViewProfile(conversation),
        },
        {
          key: "report",
          label: copy.reportUser,
          icon: "flag",
          onPress: () => onReportUser(conversation),
        },
      );
      if (onToggleBlock) {
        list.push(
          blocked
            ? {
                key: "unblock",
                label: copy.unblock,
                icon: "block",
                disabled: actionsDisabled,
                onPress: () => onToggleBlock(conversation),
              }
            : {
                key: "block",
                label: copy.block,
                icon: "block",
                destructive: true,
                disabled: actionsDisabled,
                onPress: () => onToggleBlock(conversation),
              },
        );
      }
    }
    list.push({
      key: "delete",
      label: copy.deleteChat,
      icon: "trash",
      destructive: true,
      disabled: actionsDisabled,
      onPress: () => onDelete(conversation),
    });
    return list;
  }, [
    conversation,
    actionsDisabled,
    onDelete,
    onViewListing,
    onViewProfile,
    onReportUser,
    blocked,
    onToggleBlock,
  ]);

  return (
    <SwipeToDelete
      disabled={actionsDisabled}
      onDelete={() => onDelete(conversation)}
    >
      <View
        testID={`conversation-${conversation.listingId}-${conversation.otherId}`}
        className="flex-row items-center gap-2 bg-surface pr-2"
      >
        <Pressable
          {...contextMenuProps(actions, name)}
          accessibilityRole="button"
          accessibilityLabel={conversationRowLabel({
            name,
            listingTitle,
            preview,
            time,
            unread: unread > 0 ? formatCount(unread) : null,
          })}
          onPress={() => onOpen(conversation)}
          className="min-h-[76px] flex-1 flex-row items-center gap-3 py-3 pl-4 active:bg-fill web:hover:bg-fill web:focus-visible:bg-fill web:outline-none"
        >
          <View
            aria-hidden
            className="items-center justify-center overflow-hidden rounded-md bg-fill"
            style={[continuousCorners, { width: THUMB, height: THUMB }]}
          >
            {imageUrl ? (
              <Image
                source={{ uri: imageUrl }}
                style={{ width: THUMB, height: THUMB }}
                contentFit="cover"
                cachePolicy="memory-disk"
                recyclingKey={imageUrl}
                accessible={false}
                alt=""
              />
            ) : (
              <Icon name="box" size={24} color="labelTertiary" />
            )}
          </View>
          <View aria-hidden className="flex-1 gap-0.5">
            <View className="flex-row items-center gap-2">
              {isUnread ? <Badge dot tone="tint" /> : null}
              <Text
                variant="headline"
                weight={isUnread ? "bold" : "semibold"}
                numberOfLines={1}
                className="flex-1"
              >
                {`${name} `}
              </Text>
            </View>
            <Text variant="subheadline" tone="secondary" numberOfLines={1}>
              {`${listingTitle} `}
            </Text>
            <Text
              variant="subheadline"
              tone={isUnread ? "primary" : "secondary"}
              weight={isUnread ? "semibold" : "regular"}
              numberOfLines={1}
            >
              {`${preview} `}
            </Text>
          </View>
        </Pressable>
        <View className="items-end gap-1 self-stretch py-3">
          <Text
            aria-hidden
            variant="footnote"
            tone={isUnread ? "tint" : "secondary"}
            weight={isUnread ? "semibold" : "regular"}
            className="pr-3"
          >
            {time}
          </Text>
          <View className="flex-row items-center gap-1">
            <View aria-hidden>
              <Badge count={unread} />
            </View>
            <MoreButton
              actions={actions}
              title={name}
              size={36}
              color="labelSecondary"
              accessibilityLabel={`${copy.moreActions}, ${name}`}
            />
          </View>
        </View>
      </View>
    </SwipeToDelete>
  );
}

export const ConversationRow = memo(ConversationRowBase);
