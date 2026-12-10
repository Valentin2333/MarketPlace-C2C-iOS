import { Stack, useLocalSearchParams } from "expo-router";
import {
  ListingReportScreen,
  moderationCopy,
  routeId,
} from "@/features/moderation";

export default function ListingReportRoute() {
  const { listingId } = useLocalSearchParams();
  return (
    <>
      <Stack.Screen
        options={{
          title: moderationCopy.admin.reportedListing,
          headerLargeTitleEnabled: false,
        }}
      />
      <ListingReportScreen listingId={routeId(listingId)} />
    </>
  );
}
