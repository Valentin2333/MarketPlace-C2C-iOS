import { memo } from "react";
import { Pressable, View } from "react-native";
import { contextMenuProps, cx, Icon, type MenuAction, Text } from "@/ui";
import { copy } from "../copy";
import { bubbleLabel } from "../model/labels";
import type { BubbleStatus, ThreadMessageItem } from "../model/threadItems";

export type ChatBubbleProps = {
  item: ThreadMessageItem;
  senderName: string;
  time: string;
  actions: readonly MenuAction[];
  onPressFailed?: (item: ThreadMessageItem) => void;
};

const statusCopy: Record<BubbleStatus, string> = {
  sending: copy.sending,
  failed: copy.notSent,
  sent: copy.sent,
  seen: copy.seen,
};

function ChatBubbleBase({
  item,
  senderName,
  time,
  actions,
  onPressFailed,
}: ChatBubbleProps) {
  const { message, mine, status, showTime, firstInGroup } = item;
  const failed = status === "failed";
  const sending = status === "sending";
  const meta = [showTime || status ? time : null, status && statusCopy[status]]
    .filter(Boolean)
    .join(" · ");

  return (
    <View
      testID={`bubble-${item.key}`}
      className={cx(
        "px-4",
        firstInGroup ? "mt-3" : "mt-1",
        mine ? "items-end" : "items-start",
      )}
    >
      <Pressable
        {...contextMenuProps(actions, copy.messageActions)}
        accessibilityRole={failed ? "button" : "text"}
        accessibilityLabel={bubbleLabel({
          mine,
          senderName,
          time,
          body: message.body,
          status,
        })}
        accessibilityHint={failed ? copy.retryHint : undefined}
        onPress={failed ? () => onPressFailed?.(item) : undefined}
        className={cx(
          "max-w-[78%] flex-row items-start gap-2 rounded-2xl px-3.5 py-2.5 web:outline-none web:focus-visible:ring-2 web:focus-visible:ring-tint",
          mine
            ? failed
              ? "border border-danger bg-danger-muted"
              : "bg-tint"
            : "border border-separator bg-surface",
          sending && "opacity-70",
        )}
      >
        {failed ? (
          <View className="pt-0.5">
            <Icon name="warning" size={16} color="danger" />
          </View>
        ) : null}
        <Text
          variant="body"
          tone={mine && !failed ? "onTint" : "primary"}
          selectable={false}
          className="shrink"
        >
          {message.body}
        </Text>
      </Pressable>
      {meta ? (
        <Text
          variant="caption2"
          tone={failed ? "danger" : "secondary"}
          importantForAccessibility="no"
          accessibilityElementsHidden
          className="mt-1 px-1"
        >
          {meta}
        </Text>
      ) : null}
    </View>
  );
}

export const ChatBubble = memo(ChatBubbleBase);
