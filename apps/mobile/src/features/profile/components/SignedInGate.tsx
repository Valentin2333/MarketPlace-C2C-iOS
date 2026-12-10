import { type Href, useRouter } from "expo-router";
import type { ReactNode } from "react";
import { View } from "react-native";
import { useSession } from "@/features/session";
import { EmptyState, SkeletonList } from "@/ui";
import { profileCopy } from "../model/copy";

export type SignedInGateProps = {
  returnTo: string;
  children: ReactNode;
};

export function SignedInGate({ returnTo, children }: SignedInGateProps) {
  const router = useRouter();
  const { status, user } = useSession();
  if (status === "restoring") {
    return (
      <View className="flex-1 bg-bg py-4">
        <SkeletonList rows={4} label="Loading your account" />
      </View>
    );
  }
  if (status !== "signedIn" || !user) {
    return (
      <EmptyState
        icon="person"
        title="Log in to continue"
        body={profileCopy.guestCard}
        action={{
          label: "Log in",
          onPress: () =>
            router.push({
              pathname: "/login",
              params: { returnTo },
            } as Href),
        }}
        testID="signed-out"
      />
    );
  }
  return children;
}
