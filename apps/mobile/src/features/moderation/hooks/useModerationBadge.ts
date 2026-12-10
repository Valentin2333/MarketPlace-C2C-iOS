import {
  useAdminListingReports,
  useAdminUserReports,
} from "@marketplace/api-client/query";
import { useSession } from "@/features/session";
import { useAdminMessageReports } from "./useMessageReports";

function unseen(rows: readonly { unseenCount: number }[] | undefined): number {
  return (rows ?? []).reduce((sum, row) => sum + row.unseenCount, 0);
}

export function useModerationBadgeCount(): number {
  const { isAdmin } = useSession();
  const listings = useAdminListingReports({ enabled: isAdmin });
  const users = useAdminUserReports({ enabled: isAdmin });
  const messages = useAdminMessageReports();
  if (!isAdmin) return 0;
  return unseen(listings.data) + unseen(users.data) + unseen(messages.data);
}
