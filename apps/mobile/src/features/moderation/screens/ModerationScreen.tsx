import {
  useAdminListingReports,
  useAdminUserReports,
  useAdminUserSearch,
  useAdminUsers,
} from "@marketplace/api-client/query";
import {
  type AdminUser,
  type AdminUserFilter,
  formatRelativeTime,
} from "@marketplace/shared";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { View } from "react-native";
import { useSession } from "@/features/session";
import {
  Badge,
  Button,
  deviceLocale,
  IconButton,
  ListSection,
  QueryState,
  ScreenScroll,
  SearchField,
  type Segment,
  SegmentedControl,
  SkeletonList,
  Text,
} from "@/ui";
import { AdminOnly } from "../components/AdminOnly";
import { AdminRow } from "../components/AdminRow";
import { useAdminActions } from "../hooks/useAdminActions";
import { useIsOnline } from "../hooks/useIsOnline";
import {
  useAdminMessageReports,
  useMessageReportsEnabled,
} from "../hooks/useMessageReports";
import { moderationCopy } from "../model/copy";
import { parseModerationTab, parseUserScope } from "../model/params";
import { reasonSummary } from "../model/reasons";
import {
  listingReportHref,
  type ModerationTab,
  messageReportHref,
  type UserScope,
  userReportHref,
} from "../model/routes";

const copy = moderationCopy.admin;
const SEARCH_MIN = 2;
const SEARCH_DEBOUNCE_MS = 300;

export function ModerationScreen() {
  return (
    <AdminOnly>
      <Moderation />
    </AdminOnly>
  );
}

function when(value: string): string {
  return formatRelativeTime(value, deviceLocale());
}

function Moderation() {
  const params = useLocalSearchParams<{ tab?: string; filter?: string }>();
  const router = useRouter();
  const messagesEnabled = useMessageReportsEnabled();
  const requested = parseModerationTab(params.tab);
  const tab: ModerationTab =
    requested === "messages" && !messagesEnabled ? "reports" : requested;
  const scope = parseUserScope(params.filter);

  const segments: Segment<ModerationTab>[] = [
    { value: "reports", label: copy.tabs.reports },
    { value: "users", label: copy.tabs.users },
    ...(messagesEnabled
      ? [{ value: "messages" as const, label: copy.tabs.messages }]
      : []),
  ];

  return (
    <View className="flex-1 bg-bg">
      <View className="px-4 pt-3 pb-2">
        <SegmentedControl
          accessibilityLabel={copy.title}
          segments={segments}
          value={tab}
          onChange={(next) =>
            router.setParams({
              tab: next,
              filter: next === "users" ? scope : undefined,
            })
          }
        />
      </View>
      {tab === "reports" ? <ListingReportsTab /> : null}
      {tab === "users" ? (
        <UsersTab
          scope={scope}
          onScope={(next) => router.setParams({ tab: "users", filter: next })}
        />
      ) : null}
      {tab === "messages" ? <MessageReportsTab /> : null}
    </View>
  );
}

function DismissButton({
  label,
  onPress,
  disabled,
}: {
  label: string;
  onPress: () => void;
  disabled: boolean;
}) {
  return (
    <IconButton
      icon="trash"
      color="danger"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
    />
  );
}

function ListingReportsTab() {
  const { isAdmin } = useSession();
  const router = useRouter();
  const online = useIsOnline();
  const query = useAdminListingReports({ enabled: isAdmin });
  const actions = useAdminActions();
  return (
    <ScreenScroll onRefresh={() => query.refetch()}>
      <QueryState
        query={query}
        offline={!online}
        isEmpty={(rows) => rows.length === 0}
        loading={<SkeletonList rows={5} />}
        empty={{ icon: "flag", title: copy.noReportedListings }}
      >
        {(rows) => (
          <ListSection className="my-3">
            {rows.map((row) => (
              <AdminRow
                key={row.listingId}
                testID="listing-report-row"
                title={row.listingTitle}
                subtitle={`${copy.reportCount(row.count)} · ${reasonSummary("listing", row.reasons)}`}
                meta={when(row.lastReportedAt)}
                unseen={row.unseenCount > 0}
                onPress={() => router.push(listingReportHref(row.listingId))}
                trailing={
                  <DismissButton
                    label={`${copy.dismiss}, ${row.listingTitle}`}
                    disabled={!online || actions.dismissing}
                    onPress={() => actions.dismiss("listing", row.listingId)}
                  />
                }
              />
            ))}
          </ListSection>
        )}
      </QueryState>
    </ScreenScroll>
  );
}

function useDebounced(value: string): string {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [value]);
  return debounced;
}

const scopeSegments: Segment<UserScope>[] = [
  { value: "all", label: copy.scopes.all },
  { value: "reported", label: copy.scopes.reported },
  { value: "banned", label: copy.scopes.banned },
];

function UsersTab({
  scope,
  onScope,
}: {
  scope: UserScope;
  onScope: (scope: UserScope) => void;
}) {
  const [text, setText] = useState("");
  const search = useDebounced(text.trim());
  const searching = search.length >= SEARCH_MIN;
  return (
    <View className="flex-1">
      <View className="gap-2 px-4 pb-1">
        <SearchField
          value={text}
          onChangeText={setText}
          placeholder={copy.searchPlaceholder}
          accessibilityLabel={copy.searchPlaceholder}
          autoCapitalize="none"
          autoCorrect={false}
          inputMode="email"
        />
        <SegmentedControl
          accessibilityLabel="Filter users"
          segments={scopeSegments}
          value={scope}
          onChange={onScope}
        />
        {text.trim().length > 0 && !searching ? (
          <Text variant="footnote" tone="secondary">
            {copy.searchMin}
          </Text>
        ) : null}
      </View>
      {searching ? (
        <UserSearchResults q={search} scope={scope} />
      ) : scope === "reported" ? (
        <ReportedUsers />
      ) : (
        <AllUsers filter={scope} />
      )}
    </View>
  );
}

function UserRows({ users }: { users: readonly AdminUser[] }) {
  const router = useRouter();
  const actions = useAdminActions();
  const { user: me } = useSession();
  return (
    <ListSection className="my-3">
      {users.map((user) => {
        const banned = user.role === "banned";
        const canBan = user.role !== "admin" && user.id !== me?.id;
        return (
          <AdminRow
            key={user.id}
            testID="admin-user-row"
            title={user.email}
            accessibilityLabel={[
              user.email,
              user.role === "admin" ? copy.badgeAdmin : null,
              banned ? copy.badgeBanned : null,
              user.reported ? copy.badgeReported : null,
            ]
              .filter(Boolean)
              .join(", ")}
            badges={
              <>
                {user.role === "admin" ? (
                  <Badge label={copy.badgeAdmin} tone="warning" />
                ) : null}
                {banned ? (
                  <Badge label={copy.badgeBanned} tone="danger" />
                ) : null}
                {user.reported ? (
                  <Badge label={copy.badgeReported} tone="warning" />
                ) : null}
              </>
            }
            onPress={() => router.push(userReportHref(user.id))}
            trailing={
              canBan ? (
                <Button
                  label={banned ? copy.unban : copy.ban}
                  accessibilityLabel={`${banned ? copy.unban : copy.ban} ${user.email}`}
                  variant={banned ? "tinted" : "destructive"}
                  size="small"
                  loading={actions.banningId === user.id}
                  disabled={!actions.online}
                  onPress={() =>
                    actions.toggleBan({
                      id: user.id,
                      label: user.email,
                      banned,
                    })
                  }
                />
              ) : null
            }
          />
        );
      })}
    </ListSection>
  );
}

function AllUsers({ filter }: { filter: AdminUserFilter }) {
  const { isAdmin } = useSession();
  const online = useIsOnline();
  const query = useAdminUsers(filter, { enabled: isAdmin });
  const users = query.data?.pages.flat();
  const view = {
    ...query,
    data: users,
    refetch: () => query.refetch(),
  };
  return (
    <ScreenScroll onRefresh={() => query.refetch()}>
      <QueryState
        query={view}
        offline={!online}
        isEmpty={(rows) => rows.length === 0}
        loading={<SkeletonList rows={6} />}
        empty={{
          icon: "person",
          title: filter === "banned" ? copy.noBanned : copy.noUsers,
        }}
      >
        {(rows) => (
          <>
            <UserRows users={rows} />
            {query.hasNextPage ? (
              <Button
                label={copy.loadMore}
                variant="plain"
                className="self-center"
                loading={query.isFetchingNextPage}
                disabled={!online}
                onPress={() => query.fetchNextPage()}
              />
            ) : null}
          </>
        )}
      </QueryState>
    </ScreenScroll>
  );
}

function UserSearchResults({ q, scope }: { q: string; scope: UserScope }) {
  const online = useIsOnline();
  const query = useAdminUserSearch(q, scope === "banned" ? "banned" : "all");
  const users =
    scope === "reported"
      ? query.data?.filter((user) => user.reported)
      : query.data;
  return (
    <ScreenScroll onRefresh={() => query.refetch()}>
      <QueryState
        query={{ ...query, data: users, refetch: () => query.refetch() }}
        offline={!online}
        isEmpty={(rows) => rows.length === 0}
        loading={<SkeletonList rows={4} />}
        empty={{ icon: "search", title: copy.noUsers }}
      >
        {(rows) => <UserRows users={rows} />}
      </QueryState>
    </ScreenScroll>
  );
}

function ReportedUsers() {
  const { isAdmin } = useSession();
  const router = useRouter();
  const online = useIsOnline();
  const query = useAdminUserReports({ enabled: isAdmin });
  const actions = useAdminActions();
  return (
    <ScreenScroll onRefresh={() => query.refetch()}>
      <QueryState
        query={query}
        offline={!online}
        isEmpty={(rows) => rows.length === 0}
        loading={<SkeletonList rows={5} />}
        empty={{ icon: "person", title: copy.noReportedUsers }}
      >
        {(rows) => (
          <ListSection className="my-3">
            {rows.map((row) => {
              const name = row.reportedName ?? row.reportedEmail;
              return (
                <AdminRow
                  key={row.reportedId}
                  testID="user-report-row"
                  title={name}
                  subtitle={`${copy.reportCount(row.count)} · ${reasonSummary("user", row.reasons)}`}
                  meta={`${row.reportedEmail} · ${when(row.lastReportedAt)}`}
                  unseen={row.unseenCount > 0}
                  onPress={() => router.push(userReportHref(row.reportedId))}
                  trailing={
                    <DismissButton
                      label={`${copy.dismiss}, ${name}`}
                      disabled={!online || actions.dismissing}
                      onPress={() => actions.dismiss("user", row.reportedId)}
                    />
                  }
                />
              );
            })}
          </ListSection>
        )}
      </QueryState>
    </ScreenScroll>
  );
}

function MessageReportsTab() {
  const router = useRouter();
  const online = useIsOnline();
  const query = useAdminMessageReports();
  const actions = useAdminActions();
  return (
    <ScreenScroll onRefresh={() => query.refetch()}>
      <QueryState
        query={query}
        offline={!online}
        isEmpty={(rows) => rows.length === 0}
        loading={<SkeletonList rows={5} />}
        empty={{ icon: "report", title: copy.noReportedMessages }}
      >
        {(rows) => (
          <ListSection className="my-3">
            {rows.map((row) => {
              const sender = row.senderName ?? moderationCopy.block.unknown;
              return (
                <AdminRow
                  key={row.reportId}
                  testID="message-report-row"
                  title={`“${row.bodySnapshot}”`}
                  subtitle={`${copy.from(sender)} · ${copy.reportCount(row.count)} · ${reasonSummary("message", row.reasons)}`}
                  meta={[
                    row.listingTitle ? copy.inListing(row.listingTitle) : null,
                    when(row.lastReportedAt),
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                  unseen={row.unseenCount > 0}
                  onPress={() => router.push(messageReportHref(row.reportId))}
                  trailing={
                    <DismissButton
                      label={`${copy.dismiss}, ${copy.from(sender)}`}
                      disabled={!online || actions.dismissing}
                      onPress={() => actions.dismiss("message", row.reportId)}
                    />
                  }
                />
              );
            })}
          </ListSection>
        )}
      </QueryState>
    </ScreenScroll>
  );
}
