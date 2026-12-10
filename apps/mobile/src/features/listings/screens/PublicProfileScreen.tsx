import { usePublicUser } from "@marketplace/api-client/query";
import type { PublicUserProfile } from "@marketplace/shared";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { type ReactNode, useEffect } from "react";
import { View } from "react-native";
import { describeApiError } from "@/data";
import { useIsOnline } from "@/features/favorites";
import {
  AdminBanControl,
  reportUserHref,
  useBlockUser,
} from "@/features/moderation";
import { useRequireAuth, useSession } from "@/features/session";
import {
  Avatar,
  Badge,
  Button,
  ErrorState,
  IconButton,
  type MenuAction,
  MoreButton,
  QueryState,
  ScreenScroll,
  Text,
} from "@/ui";
import { GoneState } from "../components/GoneState";
import { ProfileSkeleton } from "../components/Skeletons";
import { listingsCopy } from "../model/copy";
import { idParam } from "../model/params";
import { routes } from "../model/routes";
import { shareUrl } from "../model/share";

export type PublicProfileScreenProps = {
  id: string | null;
  renderAdminActions?: (profile: PublicUserProfile) => ReactNode;
};

function profileGone() {
  return (
    <GoneState
      title={listingsCopy.profileGoneTitle}
      body={listingsCopy.profileGone}
    />
  );
}

function ProfileContent({
  profile,
  adminActions,
}: {
  profile: PublicUserProfile;
  adminActions?: ReactNode;
}) {
  const router = useRouter();
  const requireAuth = useRequireAuth();
  const { user } = useSession();
  const blocking = useBlockUser();
  const name = profile.name?.trim() || listingsCopy.unnamed;
  const city = profile.city?.trim() || listingsCopy.noCity;
  const share = () => shareUrl(`/profile/${profile.id}`, name);
  const isSelf = user?.id === profile.id;
  const target = {
    id: profile.id,
    name: profile.name,
    avatarUrl: profile.avatarUrl,
  };
  const blocked = blocking.isBlocked(profile.id);
  const menu: MenuAction[] = [
    {
      key: "report",
      label: listingsCopy.reportUser,
      icon: "flag",
      onPress: async () => {
        if (!(await requireAuth({ returnTo: `/profile/${profile.id}` }))) {
          return;
        }
        router.push(reportUserHref(profile.id));
      },
    },
    ...(blocking.enabled
      ? [
          blocked
            ? {
                key: "unblock",
                label: listingsCopy.unblock,
                icon: "block" as const,
                disabled: blocking.pending,
                onPress: () => {
                  void blocking.unblock(target, { confirm: true });
                },
              }
            : {
                key: "block",
                label: listingsCopy.block,
                icon: "block" as const,
                destructive: true,
                disabled: blocking.pending,
                onPress: () => {
                  void blocking.block(target);
                },
              },
        ]
      : []),
  ];

  return (
    <>
      <Stack.Screen
        options={{
          title: name,
          headerRight: () => (
            <View className="flex-row items-center gap-1">
              <IconButton
                icon="share"
                accessibilityLabel={listingsCopy.shareProfile}
                onPress={share}
              />
              {isSelf ? null : (
                <MoreButton
                  testID="profile-more"
                  actions={menu}
                  title={name}
                  accessibilityLabel={listingsCopy.more}
                />
              )}
            </View>
          ),
        }}
      />
      <ScreenScroll testID="public-profile" contentContainerClassName="p-6">
        <View className="items-center gap-3">
          <Avatar name={name} uri={profile.avatarUrl} size="xlarge" />
          <Text variant="title2" weight="bold" accessibilityRole="header">
            {name}
          </Text>
          <Text tone="secondary">{city}</Text>
          {profile.role === "admin" ? (
            <Badge label={listingsCopy.admin} tone="tint" />
          ) : null}
          {profile.role === "banned" ? (
            <Badge label={listingsCopy.banned} tone="danger" />
          ) : null}
          <Button
            testID="profile-see-all"
            label={listingsCopy.seeAll}
            icon="browse"
            className="mt-4"
            onPress={() => router.push(routes.userListings(profile.id))}
          />
          {adminActions}
        </View>
      </ScreenScroll>
    </>
  );
}

export function PublicProfileScreen({
  id,
  renderAdminActions,
}: PublicProfileScreenProps) {
  const router = useRouter();
  const { user, isAdmin } = useSession();
  const online = useIsOnline();
  const query = usePublicUser(id ?? "");
  const isMe = id !== null && user?.id === id;

  useEffect(() => {
    if (isMe) router.replace(routes.ownProfile);
  }, [isMe, router]);

  if (!id) return profileGone();
  return (
    <View className="flex-1 bg-bg">
      <QueryState
        query={query}
        offline={!online}
        loading={<ProfileSkeleton />}
        renderError={(error, retry) => {
          const { kind, serverMessage } = describeApiError(error);
          if (kind === "not_found") return profileGone();
          return (
            <ErrorState
              kind={kind}
              message={serverMessage}
              onRetry={retry}
              retrying={query.fetchStatus === "fetching"}
            />
          );
        }}
      >
        {(profile) => (
          <ProfileContent
            profile={profile}
            adminActions={
              isAdmin && renderAdminActions
                ? renderAdminActions(profile)
                : undefined
            }
          />
        )}
      </QueryState>
    </View>
  );
}

export function PublicProfileRoute() {
  const params = useLocalSearchParams<{ id: string }>();
  return (
    <PublicProfileScreen
      id={idParam(params.id)}
      renderAdminActions={(profile) => (
        <AdminBanControl
          userId={profile.id}
          name={profile.name?.trim() || listingsCopy.unnamed}
        />
      )}
    />
  );
}
