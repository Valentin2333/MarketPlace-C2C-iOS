import type { AdminUserFilter } from "@marketplace/shared";
import { useInfiniteQuery, useMutation, useQuery } from "@tanstack/react-query";
import { summarizeUnread } from "./cache.ts";
import type { FeedFilters } from "./keys.ts";
import {
  blockUserMutationOptions,
  createListingMutationOptions,
  deleteAccountMutationOptions,
  deleteListingMutationOptions,
  deleteThreadMutationOptions,
  dismissMessageReportMutationOptions,
  dismissReportsMutationOptions,
  googleLoginMutationOptions,
  loginMutationOptions,
  logoutMutationOptions,
  markMessageReportSeenMutationOptions,
  markReportsSeenMutationOptions,
  markThreadReadMutationOptions,
  registerMutationOptions,
  reportListingMutationOptions,
  reportMessageMutationOptions,
  reportUserMutationOptions,
  resendVerificationMutationOptions,
  sendMessageMutationOptions,
  setUserRoleMutationOptions,
  toggleFavoriteMutationOptions,
  unblockUserMutationOptions,
  updateListingMutationOptions,
  updateProfileMutationOptions,
  verifyEmailMutationOptions,
} from "./mutations.ts";
import { useApiClient } from "./provider.ts";
import {
  adminListingReportOptions,
  adminListingReportsOptions,
  adminMessageReportOptions,
  adminMessageReportsOptions,
  adminUserReportOptions,
  adminUserReportsOptions,
  adminUserSearchOptions,
  adminUsersOptions,
  blockedUsersOptions,
  categoriesOptions,
  citiesOptions,
  configOptions,
  conversationsOptions,
  favoriteIdsOptions,
  listingDetailOptions,
  listingsByIdsOptions,
  listingsFeedOptions,
  meOptions,
  type PaginationOptions,
  publicUserOptions,
  selectFeed,
  threadOptions,
  unreadOptions,
  userListingsOptions,
} from "./queries.ts";

export interface EnabledOption {
  enabled?: boolean;
}

function withEnabled<T extends { enabled?: unknown }>(
  base: T,
  option: EnabledOption | undefined,
): T {
  return option?.enabled === false ? { ...base, enabled: false } : base;
}

function toIdSet(ids: string[]): ReadonlySet<string> {
  return new Set(ids);
}

export function useConfig(options?: EnabledOption) {
  const api = useApiClient();
  return useQuery(withEnabled(configOptions(api), options));
}

export function useMe(options?: EnabledOption) {
  const api = useApiClient();
  return useQuery(withEnabled(meOptions(api), options));
}

export function useCategories() {
  return useQuery(categoriesOptions(useApiClient()));
}

export function useCities() {
  return useQuery(citiesOptions(useApiClient()));
}

export function useInfiniteListings(
  filters: FeedFilters = {},
  options: PaginationOptions & EnabledOption = {},
) {
  const api = useApiClient();
  return useInfiniteQuery({
    ...withEnabled(listingsFeedOptions(api, filters, options), options),
    select: selectFeed,
  });
}

export function useUserListings(
  userId: string,
  options: PaginationOptions & EnabledOption = {},
) {
  const api = useApiClient();
  return useInfiniteQuery({
    ...withEnabled(userListingsOptions(api, userId, options), options),
    select: selectFeed,
  });
}

export function useListingsByIds(ids: readonly string[]) {
  return useQuery(listingsByIdsOptions(useApiClient(), ids));
}

export function useListing(id: string) {
  return useQuery(listingDetailOptions(useApiClient(), id));
}

export function useFavoriteIds(options?: EnabledOption) {
  const api = useApiClient();
  return useQuery({
    ...withEnabled(favoriteIdsOptions(api), options),
    select: toIdSet,
  });
}

export function useToggleFavorite(listingId?: string) {
  return useMutation(toggleFavoriteMutationOptions(useApiClient(), listingId));
}

export function usePublicUser(userId: string) {
  return useQuery(publicUserOptions(useApiClient(), userId));
}

export function useConversations(options?: EnabledOption) {
  const api = useApiClient();
  return useQuery(withEnabled(conversationsOptions(api), options));
}

export function useUnread(options?: EnabledOption) {
  const api = useApiClient();
  return useQuery({
    ...withEnabled(unreadOptions(api), options),
    select: summarizeUnread,
  });
}

export function useThread(listingId: string, otherId: string) {
  return useQuery(threadOptions(useApiClient(), listingId, otherId));
}

export function useSendMessage() {
  return useMutation(sendMessageMutationOptions(useApiClient()));
}

export function useMarkThreadRead() {
  return useMutation(markThreadReadMutationOptions(useApiClient()));
}

export function useDeleteChat() {
  return useMutation(deleteThreadMutationOptions(useApiClient()));
}

export function useCreateListing() {
  return useMutation(createListingMutationOptions(useApiClient()));
}

export function useUpdateListing() {
  return useMutation(updateListingMutationOptions(useApiClient()));
}

export function useDeleteListing() {
  return useMutation(deleteListingMutationOptions(useApiClient()));
}

export function useReportListing() {
  return useMutation(reportListingMutationOptions(useApiClient()));
}

export function useReportMessage() {
  return useMutation(reportMessageMutationOptions(useApiClient()));
}

export function useBlockUser() {
  return useMutation(blockUserMutationOptions(useApiClient()));
}

export function useUnblockUser() {
  return useMutation(unblockUserMutationOptions(useApiClient()));
}

export function useReportUser() {
  return useMutation(reportUserMutationOptions(useApiClient()));
}

export function useUpdateProfile() {
  return useMutation(updateProfileMutationOptions(useApiClient()));
}

export function useDeleteAccount() {
  return useMutation(deleteAccountMutationOptions(useApiClient()));
}

export function useLogin() {
  return useMutation(loginMutationOptions(useApiClient()));
}

export function useGoogleLogin() {
  return useMutation(googleLoginMutationOptions(useApiClient()));
}

export function useVerifyEmail() {
  return useMutation(verifyEmailMutationOptions(useApiClient()));
}

export function useRegister() {
  return useMutation(registerMutationOptions(useApiClient()));
}

export function useResendVerification() {
  return useMutation(resendVerificationMutationOptions(useApiClient()));
}

export function useLogout() {
  return useMutation(logoutMutationOptions(useApiClient()));
}

export function useAdminListingReports(options?: EnabledOption) {
  const api = useApiClient();
  return useQuery(withEnabled(adminListingReportsOptions(api), options));
}

export function useAdminListingReport(listingId: string) {
  return useQuery(adminListingReportOptions(useApiClient(), listingId));
}

export function useAdminUserReports(options?: EnabledOption) {
  const api = useApiClient();
  return useQuery(withEnabled(adminUserReportsOptions(api), options));
}

export function useAdminUserReport(userId: string) {
  return useQuery(adminUserReportOptions(useApiClient(), userId));
}

export function useAdminMessageReports(options?: EnabledOption) {
  const api = useApiClient();
  return useQuery(withEnabled(adminMessageReportsOptions(api), options));
}

export function useAdminMessageReport(
  reportId: string,
  options?: EnabledOption,
) {
  const api = useApiClient();
  return useQuery(
    withEnabled(adminMessageReportOptions(api, reportId), options),
  );
}

export function useMarkMessageReportSeen() {
  return useMutation(markMessageReportSeenMutationOptions(useApiClient()));
}

export function useDismissMessageReport() {
  return useMutation(dismissMessageReportMutationOptions(useApiClient()));
}

export function useBlockedUsers(options?: EnabledOption) {
  const api = useApiClient();
  return useQuery(withEnabled(blockedUsersOptions(api), options));
}

export function useAdminUsers(
  filter: AdminUserFilter = "all",
  options?: EnabledOption,
) {
  const api = useApiClient();
  return useInfiniteQuery(withEnabled(adminUsersOptions(api, filter), options));
}

export function useAdminUserSearch(q: string, filter: AdminUserFilter = "all") {
  return useQuery(adminUserSearchOptions(useApiClient(), q, filter));
}

export function useSetUserRole() {
  return useMutation(setUserRoleMutationOptions(useApiClient()));
}

export function useMarkReportsSeen() {
  return useMutation(markReportsSeenMutationOptions(useApiClient()));
}

export function useDismissReports() {
  return useMutation(dismissReportsMutationOptions(useApiClient()));
}
