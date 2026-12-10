import {
  useAdminListingReports,
  useAdminUserReports,
} from "@marketplace/api-client/query";

export function useAdminUnseenCount(isAdmin: boolean): number {
  const listings = useAdminListingReports({ enabled: isAdmin });
  const users = useAdminUserReports({ enabled: isAdmin });
  if (!isAdmin) return 0;
  const sum = (groups: readonly { unseenCount: number }[] | undefined) =>
    (groups ?? []).reduce((total, group) => total + group.unseenCount, 0);
  return sum(listings.data) + sum(users.data);
}
