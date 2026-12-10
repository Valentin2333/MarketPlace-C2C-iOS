import { View } from "react-native";
import { Skeleton, SkeletonGroup, SkeletonText } from "@/ui";

export function ListingDetailSkeleton() {
  return (
    <SkeletonGroup className="flex-1 bg-bg">
      <Skeleton
        height={undefined}
        className="aspect-[4/3] w-full rounded-none"
      />
      <View className="gap-3 p-4">
        <Skeleton height={24} width={96} className="rounded-full" />
        <Skeleton height={26} width="80%" />
        <Skeleton height={30} width="40%" />
        <Skeleton height={14} width="55%" />
        <Skeleton height={44} className="mt-2 rounded-md" />
        <SkeletonText lines={4} className="mt-4" />
      </View>
    </SkeletonGroup>
  );
}

export function ProfileSkeleton() {
  return (
    <SkeletonGroup className="flex-1 items-center gap-3 bg-bg p-6">
      <Skeleton width={96} height={96} className="rounded-full" />
      <Skeleton width="50%" height={24} />
      <Skeleton width="30%" height={14} />
      <Skeleton width="60%" height={44} className="mt-4 rounded-md" />
    </SkeletonGroup>
  );
}
