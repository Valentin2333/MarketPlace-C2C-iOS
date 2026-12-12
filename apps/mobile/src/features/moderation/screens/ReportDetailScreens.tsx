import {
  useAdminListingReport,
  useAdminUserReport,
  usePublicUser,
} from "@marketplace/api-client/query";
import { formatAbsoluteDateTime } from "@marketplace/shared";
import { useRouter } from "expo-router";
import type { ReactNode } from "react";
import { View } from "react-native";
import { useSession } from "@/features/session";
import {
  Badge,
  Button,
  deviceLocale,
  ErrorState,
  ListRow,
  ListSection,
  QueryState,
  ScreenScroll,
  Text,
} from "@/ui";
import { AdminOnly } from "../components/AdminOnly";
import { ReportEntries } from "../components/ReportEntries";
import { useAdminActions } from "../hooks/useAdminActions";
import { useIsOnline } from "../hooks/useIsOnline";
import { useMarkSeenOnce } from "../hooks/useMarkSeenOnce";
import {
  useAdminMessageReport,
  useMessageReportsEnabled,
} from "../hooks/useMessageReports";
import { moderationCopy } from "../model/copy";
import { listingHref, profileHref } from "../model/routes";

const copy = moderationCopy.admin;

function Invalid() {
  return <ErrorState kind="not_found" />;
}

function Actions({ children }: { children: ReactNode }) {
  return <View className="mx-4 gap-3">{children}</View>;
}

function useLeave() {
  const router = useRouter();
  return () => {
    if (router.canGoBack()) router.back();
    else router.replace("/admin");
  };
}

export function ListingReportScreen({
  listingId,
}: {
  listingId: string | null;
}) {
  return (
    <AdminOnly>
      {listingId ? <ListingReport listingId={listingId} /> : <Invalid />}
    </AdminOnly>
  );
}

function ListingReport({ listingId }: { listingId: string }) {
  const router = useRouter();
  const online = useIsOnline();
  const query = useAdminListingReport(listingId);
  const actions = useAdminActions();
  const leave = useLeave();
  useMarkSeenOnce("listing", listingId, query.status === "success");

  return (
    <ScreenScroll onRefresh={() => query.refetch()}>
      <QueryState query={query} offline={!online}>
        {(detail) => (
          <View className="gap-6 py-4">
            <ListSection header={copy.reportedListing}>
              {detail.listing ? (
                <ListRow
                  icon="tag"
                  title={detail.listing.title}
                  accessibilityHint={copy.openListing}
                  onPress={() =>
                    detail.listing &&
                    router.push(listingHref(detail.listing.id))
                  }
                />
              ) : (
                <ListRow icon="warning" title={copy.listingGone} />
              )}
            </ListSection>
            <Actions>
              {detail.reports.length > 0 ? (
                <Button
                  label={copy.dismiss}
                  variant="tinted"
                  icon="trash"
                  fullWidth
                  loading={actions.dismissing}
                  disabled={!online}
                  onPress={async () => {
                    if (await actions.dismiss("listing", listingId)) leave();
                  }}
                />
              ) : null}
              {detail.listing ? (
                <Button
                  label={copy.removeListing}
                  variant="destructive"
                  fullWidth
                  loading={actions.removing}
                  disabled={!online}
                  onPress={async () => {
                    if (await actions.removeListing(listingId)) leave();
                  }}
                />
              ) : null}
            </Actions>
            <ReportEntries
              kind="listing"
              reports={detail.reports}
              emptyTitle={copy.noReportsListing}
            />
          </View>
        )}
      </QueryState>
    </ScreenScroll>
  );
}

function BanControl({
  userId,
  label,
  centered = false,
}: {
  userId: string;
  label: string;
  centered?: boolean;
}) {
  const profile = usePublicUser(userId);
  const actions = useAdminActions();
  const { user: me } = useSession();
  const role = profile.data?.role;
  if (!role) return null;
  const banned = role === "banned";
  return (
    <View className="gap-2">
      <View
        className={
          centered
            ? "flex-row items-center justify-center gap-2"
            : "flex-row items-center gap-2"
        }
      >
        <Text tone="secondary">{copy.accountStatus}</Text>
        <Badge
          label={
            role === "admin"
              ? copy.statusAdmin
              : banned
                ? copy.statusBanned
                : copy.statusActive
          }
          tone={role === "admin" ? "warning" : banned ? "danger" : "success"}
        />
      </View>
      {role !== "admin" && userId !== me?.id ? (
        <Button
          label={banned ? copy.unbanUser : copy.banUser}
          variant={banned ? "tinted" : "destructive"}
          icon={banned ? "check.circle" : "block"}
          fullWidth
          loading={actions.banning}
          disabled={!actions.online}
          onPress={() => actions.toggleBan({ id: userId, label, banned })}
        />
      ) : null}
    </View>
  );
}

export function AdminBanControl({
  userId,
  name,
  centered = false,
}: {
  userId: string;
  name: string;
  centered?: boolean;
}) {
  const { isAdmin } = useSession();
  if (!isAdmin) return null;
  return <BanControl userId={userId} label={name} centered={centered} />;
}

export function UserReportScreen({ userId }: { userId: string | null }) {
  return (
    <AdminOnly>
      {userId ? <UserReport userId={userId} /> : <Invalid />}
    </AdminOnly>
  );
}

function UserReport({ userId }: { userId: string }) {
  const router = useRouter();
  const online = useIsOnline();
  const query = useAdminUserReport(userId);
  const actions = useAdminActions();
  const leave = useLeave();
  useMarkSeenOnce("user", userId, query.status === "success");

  return (
    <ScreenScroll onRefresh={() => query.refetch()}>
      <QueryState query={query} offline={!online}>
        {(detail) => {
          const label = detail.user?.name ?? moderationCopy.block.unknown;
          return (
            <View className="gap-6 py-4">
              <ListSection header={copy.reportedUser}>
                {detail.user ? (
                  <ListRow
                    icon="person"
                    title={label}
                    accessibilityHint={copy.openProfile}
                    onPress={() => router.push(profileHref(userId))}
                  />
                ) : (
                  <ListRow icon="warning" title={copy.userGone} />
                )}
              </ListSection>
              <Actions>
                {detail.user ? (
                  <BanControl userId={userId} label={label} />
                ) : null}
                {detail.reports.length > 0 ? (
                  <Button
                    label={copy.dismiss}
                    variant="tinted"
                    icon="trash"
                    fullWidth
                    loading={actions.dismissing}
                    disabled={!online}
                    accessibilityLabel={`${copy.dismiss}, ${label}`}
                    onPress={async () => {
                      if (await actions.dismiss("user", userId)) leave();
                    }}
                  />
                ) : null}
              </Actions>
              <ReportEntries
                kind="user"
                reports={detail.reports}
                emptyTitle={copy.noReportsUser}
              />
            </View>
          );
        }}
      </QueryState>
    </ScreenScroll>
  );
}

export function MessageReportScreen({ reportId }: { reportId: string | null }) {
  const enabled = useMessageReportsEnabled();
  return (
    <AdminOnly>
      {reportId && enabled ? (
        <MessageReport reportId={reportId} />
      ) : (
        <Invalid />
      )}
    </AdminOnly>
  );
}

function MessageReport({ reportId }: { reportId: string }) {
  const router = useRouter();
  const online = useIsOnline();
  const query = useAdminMessageReport(reportId);
  const actions = useAdminActions();
  const leave = useLeave();
  useMarkSeenOnce("message", reportId, query.status === "success");

  return (
    <ScreenScroll onRefresh={() => query.refetch()}>
      <QueryState query={query} offline={!online}>
        {(detail) => {
          const sender = detail.sender;
          const senderName =
            sender?.name ?? sender?.email ?? moderationCopy.block.unknown;
          const sentAt = formatAbsoluteDateTime(
            detail.message.sentAt,
            deviceLocale(),
          );
          return (
            <View className="gap-6 py-4">
              <View className="mx-4 gap-2">
                <Text
                  variant="footnote"
                  tone="secondary"
                  accessibilityRole="header"
                  className="uppercase tracking-[0.3px]"
                >
                  {copy.reportedMessage}
                </Text>
                <View
                  accessible
                  accessibilityLabel={`${copy.from(senderName)}: ${detail.message.body}`}
                  className="gap-1 rounded-lg border-l-4 border-border bg-surface p-4"
                >
                  <Text>{detail.message.body}</Text>
                  <Text variant="footnote" tone="secondary">
                    {[copy.from(senderName), sentAt]
                      .filter(Boolean)
                      .join(" · ")}
                  </Text>
                  {detail.message.id === null ? (
                    <Text variant="footnote" tone="secondary">
                      {copy.messageGone}
                    </Text>
                  ) : null}
                </View>
              </View>
              <ListSection>
                {sender ? (
                  <ListRow
                    icon="person"
                    title={senderName}
                    accessibilityHint={copy.openProfile}
                    onPress={() => router.push(profileHref(sender.id))}
                  />
                ) : (
                  <ListRow icon="warning" title={copy.userGone} />
                )}
                {detail.listing ? (
                  <ListRow
                    icon="tag"
                    title={detail.listing.title}
                    accessibilityHint={copy.openListing}
                    onPress={() =>
                      detail.listing &&
                      router.push(listingHref(detail.listing.id))
                    }
                  />
                ) : (
                  <ListRow icon="warning" title={copy.listingGone} />
                )}
              </ListSection>
              <Actions>
                {sender ? (
                  <BanControl userId={sender.id} label={senderName} />
                ) : null}
                {detail.reports.length > 0 ? (
                  <Button
                    label={copy.dismiss}
                    variant="tinted"
                    icon="trash"
                    fullWidth
                    loading={actions.dismissing}
                    disabled={!online}
                    onPress={async () => {
                      if (await actions.dismiss("message", reportId)) leave();
                    }}
                  />
                ) : null}
              </Actions>
              <ReportEntries
                kind="message"
                reports={detail.reports}
                emptyTitle={copy.noReportsMessage}
              />
            </View>
          );
        }}
      </QueryState>
    </ScreenScroll>
  );
}
