import {
  type AssignableRole,
  type AuthUser,
  type Conversation,
  type CreatedId,
  type EmailBody,
  ERROR_CODES,
  type GoogleAuthBody,
  type ListingBody,
  type ListingDetail,
  type ListingReportGroup,
  type LoginBody,
  type Message,
  type PublicUserProfile,
  type RegisterBody,
  type ReportListingBody,
  type ReportUserBody,
  type UnreadRow,
  type UpdateProfileBody,
  type UserReportGroup,
  type VerifyEmailConfirmBody,
} from "@marketplace/shared";
import type {
  MessageReportGroup,
  ReportMessageBody,
} from "@marketplace/shared/planned";
import { mutationOptions, type QueryClient } from "@tanstack/react-query";
import type { ApiClient, SessionUser } from "../client.ts";
import { hasErrorCode, isApiError, isHttpStatus } from "../errors.ts";
import { retryOnceOnTimeout } from "../retry.ts";
import {
  type BlockTarget,
  createClientMessageId,
  findDeliveredMessage,
  getCachedMe,
  getMeId,
  hideBlockedUser,
  listingSellerIs,
  reconcileSentMessage,
  refreshAfterBlockChange,
  removeListingFromCaches,
  serverMessageIds,
  setFavoriteMembership,
  setThreadMessageStatus,
  showUnblockedUser,
  type ThreadMessage,
} from "./cache.ts";
import { type AdminReportKind, mutationKeys, queryKeys } from "./keys.ts";

export interface ToggleFavoriteVariables {
  listingId: string;
  favorite: boolean;
}

export interface ThreadVariables {
  listingId: string;
  otherId: string;
}

export interface SendMessageVariables extends ThreadVariables {
  body: string;
  clientId?: string;
}

export interface UpdateListingVariables {
  id: string;
  body: ListingBody;
}

export interface ReportListingVariables extends ReportListingBody {
  listingId: string;
}

export interface ReportUserVariables extends ReportUserBody {
  userId: string;
}

export interface ReportMessageVariables extends ReportMessageBody {
  messageId: string;
}

export interface SetUserRoleVariables {
  userId: string;
  role: AssignableRole;
}

export interface AdminReportVariables {
  kind: AdminReportKind;
  id: string;
}

export function favoriteScopeId(listingId: string): string {
  return `favorite:${listingId}`;
}

function runFavoriteToggle(api: ApiClient, variables: ToggleFavoriteVariables) {
  return variables.favorite
    ? api.favorites.add(variables.listingId)
    : api.favorites.remove(variables.listingId);
}

function runMarkThreadRead(api: ApiClient, variables: ThreadVariables) {
  return api.messages.markRead(variables.listingId, variables.otherId);
}

function runMarkReportsSeen(api: ApiClient, variables: AdminReportVariables) {
  return variables.kind === "listing"
    ? api.admin.markListingReportsSeen(variables.id)
    : api.admin.markUserReportsSeen(variables.id);
}

async function isListingGone(
  api: ApiClient,
  variables: ToggleFavoriteVariables,
  error: unknown,
): Promise<boolean> {
  if (isHttpStatus(error, 404)) return true;
  const unexplainedServerError =
    variables.favorite &&
    isHttpStatus(error, 500) &&
    isApiError(error) &&
    error.code === null;
  if (!unexplainedServerError) return false;
  try {
    await api.listings.get(variables.listingId);
    return false;
  } catch (lookupError) {
    return isHttpStatus(lookupError, 404);
  }
}

export function toggleFavoriteMutationOptions(
  api: ApiClient,
  listingId?: string,
) {
  return mutationOptions<
    void,
    Error,
    ToggleFavoriteVariables,
    { previous: boolean | null }
  >({
    mutationKey: mutationKeys.favorites.toggle(),
    mutationFn: (variables) => runFavoriteToggle(api, variables),
    networkMode: "online",
    retry: retryOnceOnTimeout,
    ...(listingId ? { scope: { id: favoriteScopeId(listingId) } } : {}),
    onMutate: async (variables, { client }) => {
      if (client.getQueryData(queryKeys.favorites.ids()) === undefined) {
        return { previous: null };
      }
      await client.cancelQueries({ queryKey: queryKeys.favorites.ids() });
      return {
        previous: setFavoriteMembership(
          client,
          variables.listingId,
          variables.favorite,
        ),
      };
    },
    onError: async (error, variables, result, { client }) => {
      if (await isListingGone(api, variables, error)) {
        removeListingFromCaches(client, variables.listingId);
        return;
      }
      if (result && result.previous !== null) {
        setFavoriteMembership(client, variables.listingId, result.previous);
      }
    },
    onSettled: async (_data, _error, _variables, _result, { client }) => {
      const pending = client.isMutating({
        mutationKey: mutationKeys.favorites.toggle(),
      });
      await Promise.all([
        client.invalidateQueries({ queryKey: queryKeys.listings.byIdsAll() }),
        pending <= 1
          ? client.invalidateQueries({ queryKey: queryKeys.favorites.ids() })
          : undefined,
      ]);
    },
  });
}

function sameThread(row: UnreadRow, variables: ThreadVariables): boolean {
  return (
    row.listing_id === variables.listingId &&
    row.sender_id === variables.otherId
  );
}

function conversationMatches(
  row: Conversation,
  variables: ThreadVariables,
): boolean {
  return (
    row.listingId === variables.listingId && row.otherId === variables.otherId
  );
}

export function markThreadReadMutationOptions(api: ApiClient) {
  return mutationOptions<
    void,
    Error,
    ThreadVariables,
    { removedRows: UnreadRow[]; previousUnread: number | null }
  >({
    mutationKey: mutationKeys.messages.markRead(),
    mutationFn: (variables) => runMarkThreadRead(api, variables),
    networkMode: "online",
    retry: retryOnceOnTimeout,
    onMutate: async (variables, { client }) => {
      await client.cancelQueries({ queryKey: queryKeys.messages.unread() });
      const rows =
        client.getQueryData<UnreadRow[]>(queryKeys.messages.unread()) ?? [];
      const removedRows = rows.filter((row) => sameThread(row, variables));
      if (removedRows.length > 0) {
        client.setQueryData<UnreadRow[]>(queryKeys.messages.unread(), (data) =>
          data?.filter((row) => !sameThread(row, variables)),
        );
      }
      const conversations = client.getQueryData<Conversation[]>(
        queryKeys.messages.conversations(),
      );
      const row = conversations?.find((item) =>
        conversationMatches(item, variables),
      );
      const previousUnread = row ? row.unread : null;
      if (row && row.unread !== 0) {
        client.setQueryData<Conversation[]>(
          queryKeys.messages.conversations(),
          (data) =>
            data?.map((item) =>
              conversationMatches(item, variables)
                ? { ...item, unread: 0 }
                : item,
            ),
        );
      }
      return { removedRows, previousUnread };
    },
    onError: (_error, variables, result, { client }) => {
      if (!result) return;
      if (result.removedRows.length > 0) {
        client.setQueryData<UnreadRow[]>(queryKeys.messages.unread(), (data) =>
          data ? [...data, ...result.removedRows] : data,
        );
      }
      const previousUnread = result.previousUnread;
      if (previousUnread !== null && previousUnread > 0) {
        client.setQueryData<Conversation[]>(
          queryKeys.messages.conversations(),
          (data) =>
            data?.map((item) =>
              conversationMatches(item, variables) && item.unread === 0
                ? { ...item, unread: previousUnread }
                : item,
            ),
        );
      }
    },
    onSettled: (_data, _error, _variables, _result, { client }) =>
      client.invalidateQueries({ queryKey: queryKeys.messages.unread() }),
  });
}

function isAmbiguousFailure(error: unknown): boolean {
  return (
    isApiError(error) && (error.kind === "network" || error.kind === "timeout")
  );
}

async function sendWithDuplicateCheck(
  api: ApiClient,
  client: QueryClient,
  variables: SendMessageVariables,
): Promise<Message> {
  const { listingId, otherId, body } = variables;
  const knownIds = serverMessageIds(
    client.getQueryData<ThreadMessage[]>(
      queryKeys.messages.thread(listingId, otherId),
    ),
  );
  try {
    return (await api.messages.send(listingId, otherId, body)).message;
  } catch (error) {
    const meId = getMeId(client);
    if (!isAmbiguousFailure(error) || knownIds === null || meId === null) {
      throw error;
    }
    const refetched = await api.messages
      .thread(listingId, otherId)
      .catch(() => null);
    if (refetched === null) throw error;
    const delivered = findDeliveredMessage(
      refetched.messages,
      meId,
      body,
      knownIds,
    );
    if (delivered) return delivered;
    throw error;
  }
}

export function sendMessageMutationOptions(api: ApiClient) {
  return mutationOptions<
    Message,
    Error,
    SendMessageVariables,
    { clientId: string }
  >({
    mutationKey: mutationKeys.messages.send(),
    mutationFn: (variables, { client }) =>
      sendWithDuplicateCheck(api, client, variables),
    retry: 0,
    onMutate: async (variables, { client }) => {
      const key = queryKeys.messages.thread(
        variables.listingId,
        variables.otherId,
      );
      const clientId = variables.clientId ?? createClientMessageId();
      await client.cancelQueries({ queryKey: key, exact: true });
      const meId = getMeId(client);
      const current = client.getQueryData<ThreadMessage[]>(key);
      if (!current || meId === null) return { clientId };
      if (current.some((message) => message.clientId === clientId)) {
        client.setQueryData<ThreadMessage[]>(key, (data) =>
          setThreadMessageStatus(data, clientId, "sending"),
        );
        return { clientId };
      }
      const pending: ThreadMessage = {
        id: clientId,
        clientId,
        sender_id: meId,
        receiver_id: variables.otherId,
        body: variables.body,
        created_at: new Date().toISOString(),
        read_at: null,
        status: "sending",
      };
      client.setQueryData<ThreadMessage[]>(key, [...current, pending]);
      return { clientId };
    },
    onSuccess: (message, variables, result, { client }) => {
      client.setQueryData<ThreadMessage[]>(
        queryKeys.messages.thread(variables.listingId, variables.otherId),
        (data) => reconcileSentMessage(data, result.clientId, message),
      );
    },
    onError: (error, variables, result, { client }) => {
      if (!result) return;
      const rejected = hasErrorCode(error, ERROR_CODES.CONTENT_REJECTED);
      client.setQueryData<ThreadMessage[]>(
        queryKeys.messages.thread(variables.listingId, variables.otherId),
        (data) =>
          setThreadMessageStatus(
            data,
            result.clientId,
            rejected ? null : "failed",
          ),
      );
    },
    onSettled: (_data, _error, _variables, _result, { client }) =>
      client.invalidateQueries({
        queryKey: queryKeys.messages.conversations(),
      }),
  });
}

export function discardFailedMessage(
  client: QueryClient,
  variables: ThreadVariables & { clientId: string },
): void {
  client.setQueryData<ThreadMessage[]>(
    queryKeys.messages.thread(variables.listingId, variables.otherId),
    (data) => setThreadMessageStatus(data, variables.clientId, null),
  );
}

export function deleteThreadMutationOptions(api: ApiClient) {
  return mutationOptions<void, Error, ThreadVariables>({
    mutationKey: mutationKeys.messages.deleteThread(),
    mutationFn: (variables) =>
      api.messages.deleteThread(variables.listingId, variables.otherId),
    onSuccess: async (_data, variables, _result, { client }) => {
      client.setQueryData<Conversation[]>(
        queryKeys.messages.conversations(),
        (data) => data?.filter((row) => !conversationMatches(row, variables)),
      );
      client.removeQueries({
        queryKey: queryKeys.messages.thread(
          variables.listingId,
          variables.otherId,
        ),
        exact: true,
      });
      await Promise.all([
        client.invalidateQueries({ queryKey: queryKeys.messages.unread() }),
        client.invalidateQueries({
          queryKey: queryKeys.messages.conversations(),
        }),
      ]);
    },
  });
}

async function invalidateListingLists(
  client: QueryClient,
  extra: readonly (readonly unknown[])[] = [],
): Promise<void> {
  await Promise.all(
    [
      queryKeys.listings.feeds(),
      queryKeys.listings.byUsers(),
      queryKeys.listings.byIdsAll(),
      queryKeys.listings.cities(),
      ...extra,
    ].map((queryKey) => client.invalidateQueries({ queryKey })),
  );
}

export function createListingMutationOptions(api: ApiClient) {
  return mutationOptions<CreatedId, Error, ListingBody>({
    mutationKey: mutationKeys.listings.create(),
    mutationFn: (body) => api.listings.create(body),
    onSuccess: (_data, _body, _result, { client }) =>
      invalidateListingLists(client),
  });
}

export function updateListingMutationOptions(api: ApiClient) {
  return mutationOptions<void, Error, UpdateListingVariables>({
    mutationKey: mutationKeys.listings.update(),
    mutationFn: (variables) =>
      api.listings.update(variables.id, variables.body),
    retry: retryOnceOnTimeout,
    onSuccess: (_data, variables, _result, { client }) =>
      invalidateListingLists(client, [queryKeys.listings.detail(variables.id)]),
  });
}

export function deleteListingMutationOptions(api: ApiClient) {
  return mutationOptions<void, Error, string>({
    mutationKey: mutationKeys.listings.delete(),
    mutationFn: (id) => api.listings.delete(id),
    onSuccess: (_data, id, _result, { client }) => {
      removeListingFromCaches(client, id);
      return invalidateListingLists(client, [
        queryKeys.messages.conversations(),
        queryKeys.admin.reports(),
      ]);
    },
  });
}

export function reportListingMutationOptions(api: ApiClient) {
  return mutationOptions<void, Error, ReportListingVariables>({
    mutationKey: mutationKeys.listings.report(),
    mutationFn: ({ listingId, ...body }) =>
      api.listings.report(listingId, body),
  });
}

export function reportUserMutationOptions(api: ApiClient) {
  return mutationOptions<void, Error, ReportUserVariables>({
    mutationKey: mutationKeys.users.report(),
    mutationFn: ({ userId, ...body }) => api.users.report(userId, body),
  });
}

export function updateProfileMutationOptions(api: ApiClient) {
  return mutationOptions<PublicUserProfile, Error, UpdateProfileBody>({
    mutationKey: mutationKeys.users.updateProfile(),
    mutationFn: async (body) => (await api.users.updateMe(body)).user,
    onSuccess: (user, _body, _result, { client }) => {
      client.setQueryData<AuthUser>(queryKeys.auth.me(), (me) =>
        me
          ? {
              ...me,
              name: user.name,
              city: user.city,
              avatarUrl: user.avatarUrl,
            }
          : me,
      );
      client.setQueryData(queryKeys.users.detail(user.id), user);
      return client.invalidateQueries({
        queryKey: queryKeys.listings.details(),
        predicate: (query) =>
          listingSellerIs(
            query.state.data as ListingDetail | undefined,
            user.id,
          ),
      });
    },
  });
}

export function deleteAccountMutationOptions(api: ApiClient) {
  return mutationOptions<void, Error, void>({
    mutationKey: mutationKeys.users.deleteAccount(),
    mutationFn: () => api.users.deleteMe(),
    onSuccess: (_data, _variables, _result, { client }) => client.clear(),
  });
}

export async function applySignedInUser(
  client: QueryClient,
  user: AuthUser,
): Promise<void> {
  const previous = getCachedMe(client);
  if (previous && previous.id !== user.id) client.clear();
  client.setQueryData(queryKeys.auth.me(), user);
  await Promise.all([
    client.invalidateQueries({ queryKey: queryKeys.config() }),
    client.invalidateQueries({ queryKey: queryKeys.favorites.ids() }),
  ]);
}

function sessionMutation<TVariables>(
  mutationKey: readonly unknown[],
  run: (variables: TVariables) => Promise<SessionUser>,
) {
  return mutationOptions<SessionUser, Error, TVariables>({
    mutationKey,
    mutationFn: run,
    onSuccess: (session, _variables, _result, { client }) =>
      applySignedInUser(client, session.user),
  });
}

export function loginMutationOptions(api: ApiClient) {
  return sessionMutation<LoginBody>(mutationKeys.auth.login(), (body) =>
    api.auth.login(body),
  );
}

export function googleLoginMutationOptions(api: ApiClient) {
  return sessionMutation<GoogleAuthBody>(mutationKeys.auth.google(), (body) =>
    api.auth.loginWithGoogle(body),
  );
}

export function verifyEmailMutationOptions(api: ApiClient) {
  return sessionMutation<VerifyEmailConfirmBody>(
    mutationKeys.auth.verifyEmail(),
    (body) => api.auth.verifyEmail(body),
  );
}

export function registerMutationOptions(api: ApiClient) {
  return mutationOptions<{ user: AuthUser }, Error, RegisterBody>({
    mutationKey: mutationKeys.auth.register(),
    mutationFn: (body) => api.auth.register(body),
  });
}

export function resendVerificationMutationOptions(api: ApiClient) {
  return mutationOptions<void, Error, EmailBody>({
    mutationFn: (body) => api.auth.resendVerification(body),
  });
}

export function logoutMutationOptions(api: ApiClient) {
  return mutationOptions<void, Error, void>({
    mutationKey: mutationKeys.auth.logout(),
    mutationFn: () => api.auth.logout(),
    onSettled: (_data, _error, _variables, _result, { client }) =>
      client.clear(),
  });
}

export function setUserRoleMutationOptions(api: ApiClient) {
  return mutationOptions<PublicUserProfile, Error, SetUserRoleVariables>({
    mutationKey: mutationKeys.admin.setUserRole(),
    mutationFn: async ({ userId, role }) =>
      (await api.admin.setUserRole(userId, role)).user,
    onSuccess: async (user, _variables, _result, { client }) => {
      client.setQueryData(queryKeys.users.detail(user.id), user);
      await Promise.all([
        client.invalidateQueries({ queryKey: queryKeys.admin.usersAll() }),
        client.invalidateQueries({ queryKey: queryKeys.admin.userReports() }),
      ]);
    },
  });
}

type ReportGroupRow = ListingReportGroup | UserReportGroup;

function reportListKey(kind: AdminReportKind) {
  return kind === "listing"
    ? queryKeys.admin.reports()
    : queryKeys.admin.userReports();
}

function reportDetailKey(kind: AdminReportKind, id: string) {
  return kind === "listing"
    ? queryKeys.admin.report(id)
    : queryKeys.admin.userReport(id);
}

function reportRowId(row: ReportGroupRow): string {
  return "listingId" in row ? row.listingId : row.reportedId;
}

export function markReportsSeenMutationOptions(api: ApiClient) {
  return mutationOptions<
    void,
    Error,
    AdminReportVariables,
    { previousUnseen: number | null }
  >({
    mutationKey: mutationKeys.admin.markSeen(),
    mutationFn: (variables) => runMarkReportsSeen(api, variables),
    networkMode: "online",
    retry: retryOnceOnTimeout,
    onMutate: async (variables, { client }) => {
      const key = reportListKey(variables.kind);
      await client.cancelQueries({ queryKey: key, exact: true });
      const rows = client.getQueryData<ReportGroupRow[]>(key);
      const row = rows?.find((item) => reportRowId(item) === variables.id);
      if (!row) return { previousUnseen: null };
      client.setQueryData<ReportGroupRow[]>(key, (data) =>
        data?.map((item) =>
          reportRowId(item) === variables.id
            ? { ...item, unseenCount: 0 }
            : item,
        ),
      );
      return { previousUnseen: row.unseenCount };
    },
    onError: (_error, variables, result, { client }) => {
      const previousUnseen = result?.previousUnseen ?? null;
      if (previousUnseen === null) return;
      client.setQueryData<ReportGroupRow[]>(
        reportListKey(variables.kind),
        (data) =>
          data?.map((item) =>
            reportRowId(item) === variables.id
              ? { ...item, unseenCount: previousUnseen }
              : item,
          ),
      );
    },
    onSettled: (_data, _error, variables, _result, { client }) =>
      client.invalidateQueries({
        queryKey: reportListKey(variables.kind),
        exact: true,
      }),
  });
}

export function dismissReportsMutationOptions(api: ApiClient) {
  return mutationOptions<void, Error, AdminReportVariables>({
    mutationKey: mutationKeys.admin.dismiss(),
    mutationFn: (variables) =>
      variables.kind === "listing"
        ? api.admin.dismissListingReports(variables.id)
        : api.admin.dismissUserReports(variables.id),
    onSuccess: (_data, variables, _result, { client }) => {
      const key = reportListKey(variables.kind);
      client.setQueryData<ReportGroupRow[]>(key, (data) =>
        data?.filter((item) => reportRowId(item) !== variables.id),
      );
      client.removeQueries({
        queryKey: reportDetailKey(variables.kind, variables.id),
        exact: true,
      });
      return client.invalidateQueries({ queryKey: key, exact: true });
    },
  });
}

export function blockUserMutationOptions(api: ApiClient) {
  return mutationOptions<void, Error, BlockTarget>({
    mutationKey: mutationKeys.blocks.block(),
    mutationFn: (target) => api.blocks.block(target.id),
    networkMode: "online",
    onSuccess: async (_data, target, _result, { client }) => {
      hideBlockedUser(client, target);
      await refreshAfterBlockChange(client, target.id);
    },
  });
}

export function unblockUserMutationOptions(api: ApiClient) {
  return mutationOptions<void, Error, BlockTarget>({
    mutationKey: mutationKeys.blocks.unblock(),
    mutationFn: (target) => api.blocks.unblock(target.id),
    networkMode: "online",
    onSuccess: async (_data, target, _result, { client }) => {
      showUnblockedUser(client, target.id);
      await refreshAfterBlockChange(client, target.id);
    },
  });
}

export function reportMessageMutationOptions(api: ApiClient) {
  return mutationOptions<void, Error, ReportMessageVariables>({
    mutationKey: mutationKeys.messageReports.create(),
    mutationFn: ({ messageId, ...body }) =>
      api.messageReports.create(messageId, body),
  });
}

function setMessageReportUnseen(
  client: QueryClient,
  reportId: string,
  unseenCount: number,
): void {
  client.setQueryData<MessageReportGroup[]>(
    queryKeys.admin.messageReports(),
    (rows) =>
      rows?.map((row) =>
        row.reportId === reportId ? { ...row, unseenCount } : row,
      ),
  );
}

export function markMessageReportSeenMutationOptions(api: ApiClient) {
  return mutationOptions<
    void,
    Error,
    string,
    { previousUnseen: number | null }
  >({
    mutationKey: mutationKeys.admin.markMessageReportSeen(),
    mutationFn: (reportId) => api.admin.markMessageReportsSeen(reportId),
    networkMode: "online",
    retry: retryOnceOnTimeout,
    onMutate: async (reportId, { client }) => {
      const key = queryKeys.admin.messageReports();
      await client.cancelQueries({ queryKey: key, exact: true });
      const row = client
        .getQueryData<MessageReportGroup[]>(key)
        ?.find((item) => item.reportId === reportId);
      if (!row) return { previousUnseen: null };
      setMessageReportUnseen(client, reportId, 0);
      return { previousUnseen: row.unseenCount };
    },
    onError: (_error, reportId, result, { client }) => {
      const previousUnseen = result?.previousUnseen ?? null;
      if (previousUnseen === null) return;
      setMessageReportUnseen(client, reportId, previousUnseen);
    },
    onSettled: (_data, _error, _reportId, _result, { client }) =>
      client.invalidateQueries({
        queryKey: queryKeys.admin.messageReports(),
        exact: true,
      }),
  });
}

export function dismissMessageReportMutationOptions(api: ApiClient) {
  return mutationOptions<void, Error, string>({
    mutationKey: mutationKeys.admin.dismissMessageReport(),
    mutationFn: (reportId) => api.admin.dismissMessageReports(reportId),
    onSuccess: (_data, reportId, _result, { client }) => {
      const key = queryKeys.admin.messageReports();
      client.setQueryData<MessageReportGroup[]>(key, (rows) =>
        rows?.filter((row) => row.reportId !== reportId),
      );
      client.removeQueries({
        queryKey: queryKeys.admin.messageReport(reportId),
        exact: true,
      });
      return client.invalidateQueries({ queryKey: key, exact: true });
    },
  });
}

export function registerMutationDefaults(
  client: QueryClient,
  api: ApiClient,
): void {
  client.setMutationDefaults(mutationKeys.favorites.toggle(), {
    mutationFn: (variables: ToggleFavoriteVariables) =>
      runFavoriteToggle(api, variables),
    networkMode: "online",
    retry: retryOnceOnTimeout,
  });
  client.setMutationDefaults(mutationKeys.messages.markRead(), {
    mutationFn: (variables: ThreadVariables) =>
      runMarkThreadRead(api, variables),
    networkMode: "online",
    retry: retryOnceOnTimeout,
  });
  client.setMutationDefaults(mutationKeys.admin.markSeen(), {
    mutationFn: (variables: AdminReportVariables) =>
      runMarkReportsSeen(api, variables),
    networkMode: "online",
    retry: retryOnceOnTimeout,
  });
}
