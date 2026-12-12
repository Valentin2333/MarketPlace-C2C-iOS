import { useMe } from "@marketplace/api-client/query";
import { type Href, useRouter } from "expo-router";
import { View } from "react-native";
import {
  MODERATION_HREF,
  useModerationBadgeCount,
} from "@/features/moderation";
import { useSession } from "@/features/session";
import { useIsOnline } from "@/platform/network";
import {
  Avatar,
  Badge,
  Banner,
  Button,
  Card,
  formatCount,
  List,
  ListRow,
  ListSection,
  OfflineBanner,
  ScreenScroll,
  Skeleton,
  SkeletonText,
  Text,
} from "@/ui";
import { AppearancePicker } from "../components/AppearancePicker";
import { HelpSection } from "../components/HelpSection";
import { useSignOut } from "../hooks/useSignOut";
import { useUpdateBanner } from "../hooks/useUpdateBanner";
import { profileCopy } from "../model/copy";

export const EDIT_PROFILE_PATH = "/profile/edit";
export const SETTINGS_PATH = "/settings";

function HeaderSkeleton() {
  return (
    <Card padded={false} className="mx-4 flex-row items-center gap-4 p-5">
      <Skeleton width={64} height={64} className="rounded-full" />
      <View className="flex-1">
        <SkeletonText lines={3} />
      </View>
    </Card>
  );
}

function GuestProfile() {
  const router = useRouter();
  return (
    <List>
      <Card padded={false} className="mx-4 gap-4 p-5" testID="guest-card">
        <Text variant="title3" accessibilityRole="header">
          Your account
        </Text>
        <Text tone="secondary">{profileCopy.guestCard}</Text>
        <View className="gap-3">
          <Button
            label="Log in"
            size="large"
            fullWidth
            onPress={() => router.push("/login" as Href)}
          />
          <Button
            label="Create account"
            variant="tinted"
            size="large"
            fullWidth
            onPress={() => router.push("/register" as Href)}
          />
        </View>
      </Card>
      <View className="gap-1.5">
        <Text
          variant="footnote"
          tone="secondary"
          accessibilityRole="header"
          className="px-8 uppercase tracking-[0.3px]"
        >
          Appearance
        </Text>
        <AppearancePicker />
      </View>
      <HelpSection header="Help & legal" />
    </List>
  );
}

export function ProfileScreen() {
  const router = useRouter();
  const online = useIsOnline();
  const { status, user, isAdmin } = useSession();
  const signedIn = status === "signedIn";
  const me = useMe({ enabled: signedIn });
  const openReports = useModerationBadgeCount();
  const { confirmSignOut, busy } = useSignOut();
  const update = useUpdateBanner();

  const banners = (
    <View className="gap-2 px-4">
      {update.visible ? (
        <Banner
          tone="info"
          message={profileCopy.updateAvailable}
          onDismiss={update.dismiss}
        />
      ) : null}
    </View>
  );

  if (status === "restoring") {
    return (
      <ScreenScroll contentContainerClassName="py-4">
        <HeaderSkeleton />
      </ScreenScroll>
    );
  }

  if (!signedIn || !user) {
    return (
      <ScreenScroll>
        {banners}
        <GuestProfile />
      </ScreenScroll>
    );
  }

  const name = me.data?.name ?? user.name ?? null;
  const city = me.data?.city ?? user.city ?? null;
  const email = me.data?.email ?? user.email ?? null;
  const avatarUrl = me.data?.avatarUrl ?? user.avatarUrl ?? null;
  const refreshFailed = me.status === "error" && online;

  return (
    <ScreenScroll onRefresh={() => me.refetch()}>
      {online ? null : <OfflineBanner />}
      {refreshFailed ? (
        <Banner
          tone="danger"
          message={profileCopy.meFailed}
          action={{ label: "Try again", onPress: () => void me.refetch() }}
          className="mx-4 my-2"
          testID="me-error"
        />
      ) : null}
      {banners}
      <List>
        <Card
          padded={false}
          className="mx-4 gap-4 px-5 pt-5 pb-2"
          testID="profile-header"
        >
          <View className="flex-row items-center gap-4">
            <Avatar
              name={name ?? profileCopy.unnamed}
              uri={avatarUrl}
              size="large"
            />
            <View className="flex-1 gap-0.5">
              <Text
                variant="title2"
                accessibilityRole="header"
                numberOfLines={2}
              >
                {name ?? profileCopy.unnamed}
              </Text>
              <Text variant="subheadline" tone="secondary">
                {city ?? profileCopy.noCity}
              </Text>
              {email ? (
                <Text variant="footnote" tone="secondary" numberOfLines={1}>
                  {email}
                </Text>
              ) : null}
            </View>
          </View>
          <View className="gap-1">
            <Button
              label="Edit profile"
              variant="tinted"
              icon="edit"
              fullWidth
              onPress={() => router.push(EDIT_PROFILE_PATH as Href)}
              testID="edit-profile"
            />
            <Button
              label="View public profile"
              variant="plain"
              fullWidth
              onPress={() => router.push(`/profile/${user.id}` as Href)}
            />
          </View>
        </Card>
        <ListSection>
          <ListRow
            title="My listings"
            icon="tag"
            onPress={() => router.push("/sell" as Href)}
          />
          {isAdmin ? (
            <ListRow
              title={profileCopy.moderation}
              icon="shield"
              accessibilityLabel={
                openReports > 0
                  ? profileCopy.moderationOpen(formatCount(openReports))
                  : profileCopy.moderation
              }
              trailing={openReports > 0 ? <Badge count={openReports} /> : null}
              accessory="chevron"
              onPress={() => router.push(MODERATION_HREF)}
              testID="moderation-row"
            />
          ) : null}
          <ListRow
            title="Settings"
            icon="settings"
            onPress={() => router.push(SETTINGS_PATH as Href)}
          />
        </ListSection>
        <HelpSection header="Help" />
        <View className="px-4">
          <Button
            label="Log out"
            variant="tinted"
            size="large"
            icon="logout"
            fullWidth
            loading={busy}
            onPress={confirmSignOut}
          />
        </View>
      </List>
    </ScreenScroll>
  );
}
