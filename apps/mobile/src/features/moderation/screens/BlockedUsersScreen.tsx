import { formatAbsoluteDate } from "@marketplace/shared";
import type { BlockedUser } from "@marketplace/shared/planned";
import { useState } from "react";
import { View } from "react-native";
import { useRequireAuth, useSession } from "@/features/session";
import {
  Avatar,
  Button,
  deviceLocale,
  EmptyState,
  QueryState,
  ScreenScroll,
  SkeletonList,
  Text,
} from "@/ui";
import { NotFoundState } from "../components/NotFoundState";
import { useBlockedUsers, useBlockUser } from "../hooks/useBlocks";
import { useIsOnline } from "../hooks/useIsOnline";
import { moderationCopy } from "../model/copy";

const copy = moderationCopy.block;

export function BlockedUsersScreen() {
  const { status } = useSession();
  const requireAuth = useRequireAuth();
  const query = useBlockedUsers();
  const actions = useBlockUser();
  const online = useIsOnline();

  if (!actions.enabled) return <NotFoundState />;

  if (status === "signedOut") {
    return (
      <View className="flex-1 bg-bg">
        <EmptyState
          icon="lock"
          title="Log in to see who you've blocked"
          action={{
            label: "Log in",
            onPress: () => {
              requireAuth({ returnTo: "/settings/blocked" });
            },
          }}
        />
      </View>
    );
  }

  return (
    <ScreenScroll onRefresh={() => query.refetch()}>
      <QueryState
        query={query}
        offline={!online}
        isEmpty={(users) => users.length === 0}
        loading={<SkeletonList rows={4} avatar />}
        empty={{ icon: "block", title: copy.empty, body: copy.emptyBody }}
      >
        {(users) => (
          <View className="mx-4 mt-4 overflow-hidden rounded-lg bg-surface">
            {users.map((user, index) => (
              <BlockedRow
                key={user.id}
                user={user}
                first={index === 0}
                disabled={!online}
                onUnblock={() =>
                  actions.unblock({
                    id: user.id,
                    name: user.name,
                    avatarUrl: user.avatarUrl,
                  })
                }
              />
            ))}
          </View>
        )}
      </QueryState>
    </ScreenScroll>
  );
}

type BlockedRowProps = {
  user: BlockedUser;
  first: boolean;
  disabled: boolean;
  onUnblock: () => Promise<boolean>;
};

function BlockedRow({ user, first, disabled, onUnblock }: BlockedRowProps) {
  const [busy, setBusy] = useState(false);
  const name = user.name?.trim() || copy.unknown;
  const since = formatAbsoluteDate(user.blockedAt, deviceLocale());
  const press = async () => {
    setBusy(true);
    try {
      await onUnblock();
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      {first ? null : (
        <View
          className="ml-16 h-px bg-separator"
          importantForAccessibility="no"
        />
      )}
      <View
        className="min-h-14 flex-row items-center gap-3 px-4 py-2"
        testID="blocked-row"
      >
        <Avatar name={name} uri={user.avatarUrl} size="medium" decorative />
        <View className="flex-1 gap-0.5" accessible>
          <Text>{name}</Text>
          {since ? (
            <Text variant="footnote" tone="secondary">
              {copy.since(since)}
            </Text>
          ) : null}
        </View>
        <Button
          label={copy.unblock}
          accessibilityLabel={`${copy.unblock} ${name}`}
          variant="tinted"
          size="small"
          loading={busy}
          disabled={disabled}
          onPress={press}
        />
      </View>
    </>
  );
}
