import { usePublicUser } from "@marketplace/api-client/query";
import type { PublicUserProfile } from "@marketplace/shared";
import { Stack, useRouter } from "expo-router";
import { useEffect } from "react";
import { View } from "react-native";
import { describeApiError } from "@/data";
import { useIsOnline } from "@/features/favorites";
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
import { routes } from "../model/routes";
import { shareUrl } from "../model/share";

export type PublicProfileScreenProps = { id: string | null };

function profileGone() {
  return (
    <GoneState
      title={listingsCopy.profileGoneTitle}
      body={listingsCopy.profileGone}
    />
  );
}

function ProfileContent({ profile }: { profile: PublicUserProfile }) {
  const router = useRouter();
  const requireAuth = useRequireAuth();
  const name = profile.name?.trim() || listingsCopy.unnamed;
  const city = profile.city?.trim() || listingsCopy.noCity;
  const share = () => shareUrl(`/profile/${profile.id}`, name);
  const menu: MenuAction[] = [
    {
      key: "report",
      label: listingsCopy.reportUser,
      icon: "flag",
      onPress: async () => {
        if (!(await requireAuth({ returnTo: `/profile/${profile.id}` }))) {
          return;
        }
        router.push(routes.reportUser(profile.id));
      },
    },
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
              <MoreButton
                actions={menu}
                title={name}
                accessibilityLabel={listingsCopy.more}
              />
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
        </View>
      </ScreenScroll>
    </>
  );
}

export function PublicProfileScreen({ id }: PublicProfileScreenProps) {
  const router = useRouter();
  const { user } = useSession();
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
        {(profile) => <ProfileContent profile={profile} />}
      </QueryState>
    </View>
  );
}
