import {
  type AdminUserFilter,
  type AdminUsersResponse,
  type AssignableRole,
  type AuthUser,
  type AuthUserResponse,
  adminUsersResponseSchema,
  authResponseSchema,
  authUserResponseSchema,
  type CategoriesResponse,
  type CitiesResponse,
  type ConversationsResponse,
  type CreatedId,
  categoriesResponseSchema,
  citiesResponseSchema,
  conversationsResponseSchema,
  createdIdSchema,
  type EmailBody,
  type FavoriteIds,
  favoriteIdsSchema,
  type GoogleAuthBody,
  type HealthResponse,
  healthResponseSchema,
  type ListingBody,
  type ListingDetailResponse,
  type ListingReportDetail,
  type ListingReportGroupsResponse,
  type ListingSort,
  type ListingsPage,
  type LoginBody,
  listingDetailResponseSchema,
  listingReportDetailSchema,
  listingReportGroupsResponseSchema,
  listingsPageSchema,
  type MessageResponse,
  type MessagesResponse,
  messageResponseSchema,
  messagesResponseSchema,
  type PasswordResetConfirmBody,
  type PublicUserResponse,
  publicUserResponseSchema,
  type RegisterBody,
  type ReportListingBody,
  type ReportUserBody,
  type TokenPair,
  type TurnstileVerifyResponse,
  tokenPairSchema,
  turnstileVerifyResponseSchema,
  type UnreadResponse,
  type UpdateProfileBody,
  type UploadResponse,
  type UserReportDetail,
  type UserReportGroupsResponse,
  unreadResponseSchema,
  uploadResponseSchema,
  userReportDetailSchema,
  userReportGroupsResponseSchema,
  type VerifyEmailConfirmBody,
} from "@marketplace/shared";
import {
  type AppleAuthBody,
  type BlockedUsersResponse,
  blockedUsersResponseSchema,
  type ConfigDefaultsOptions,
  type ConfigResponse,
  configResponseSchema,
  createDefaultConfig,
  type MessageReportDetail,
  type MessageReportGroupsResponse,
  messageReportDetailSchema,
  messageReportGroupsResponseSchema,
  type ReportMessageBody,
} from "@marketplace/shared/planned";
import { isHttpStatus } from "./errors.ts";
import {
  createRequester,
  type FetchLike,
  type RequestOptions,
} from "./http.ts";
import { type ApiLogger, createLog } from "./logger.ts";
import {
  createSession,
  type FreshTokenOptions,
  type TokenStore,
} from "./session.ts";
import { createUploadFormData, type UploadFile } from "./upload.ts";

export const DEFAULT_TIMEOUT_MS = 15_000;
export const LOGOUT_TIMEOUT_MS = 5_000;

export interface ApiClientOptions {
  baseUrl: string;
  tokenStore: TokenStore;
  fetch?: FetchLike;
  timeoutMs?: number | (() => number);
  appVersion?: string;
  onSessionExpired?: () => void;
  onBanned?: () => void;
  logger?: ApiLogger;
  configDefaults?: ConfigDefaultsOptions;
}

export interface SessionUser {
  user: AuthUser;
}

export interface ListingsQuery {
  q?: string;
  category?: number;
  city?: string;
  min?: number;
  max?: number;
  sort?: ListingSort;
  userId?: string;
  ids?: readonly string[];
  limit?: number;
  offset?: number;
  pagination?: "cursor";
  cursor?: string;
}

export interface ThreadQuery {
  limit?: number;
  before?: string;
}

export interface AdminUsersQuery {
  filter?: AdminUserFilter;
  limit?: number;
  offset?: number;
}

export interface AdminUserSearchQuery {
  q: string;
  filter?: AdminUserFilter;
}

export interface UploadOptions extends RequestOptions {
  fileName?: string;
}

const segment = encodeURIComponent;

const defaultFetch: FetchLike = (input, init) => globalThis.fetch(input, init);

export function createApiClient(options: ApiClientOptions) {
  const log = createLog(options.logger);
  let requestRefresh: (refreshToken: string) => Promise<TokenPair> = () =>
    Promise.reject(new Error("api client is not ready"));
  const session = createSession({
    tokenStore: options.tokenStore,
    requestRefresh: (refreshToken) => requestRefresh(refreshToken),
    onSessionExpired: options.onSessionExpired,
    onBanned: options.onBanned,
    log,
  });
  const request = createRequester({
    baseUrl: options.baseUrl,
    fetch: options.fetch ?? defaultFetch,
    timeoutMs: options.timeoutMs ?? DEFAULT_TIMEOUT_MS,
    appVersion: options.appVersion,
    session,
    log,
  });

  requestRefresh = (refreshToken) =>
    request({
      method: "POST",
      route: "POST /auth/refresh",
      path: "/auth/refresh",
      json: { refreshToken },
      schema: tokenPairSchema,
    });

  async function startSession(
    route: string,
    path: string,
    json: unknown,
    requestOptions?: RequestOptions,
  ): Promise<SessionUser> {
    const response = await request(
      { method: "POST", route, path, json, schema: authResponseSchema },
      requestOptions,
    );
    await session.setTokens(response);
    return { user: response.user };
  }

  const auth = {
    register: (body: RegisterBody, o?: RequestOptions) =>
      request<AuthUserResponse>(
        {
          method: "POST",
          route: "POST /auth/register",
          path: "/auth/register",
          json: body,
          schema: authUserResponseSchema,
        },
        o,
      ),
    login: (body: LoginBody, o?: RequestOptions) =>
      startSession("POST /auth/login", "/auth/login", body, o),
    loginWithGoogle: (body: GoogleAuthBody, o?: RequestOptions) =>
      startSession("POST /auth/google", "/auth/google", body, o),
    apple: (body: AppleAuthBody, o?: RequestOptions) =>
      startSession("POST /auth/apple", "/auth/apple", body, o),
    verifyEmail: (body: VerifyEmailConfirmBody, o?: RequestOptions) =>
      startSession(
        "POST /auth/verify-email/confirm",
        "/auth/verify-email/confirm",
        body,
        o,
      ),
    resendVerification: (body: EmailBody, o?: RequestOptions) =>
      request<void>(
        {
          method: "POST",
          route: "POST /auth/verify-email/resend",
          path: "/auth/verify-email/resend",
          json: body,
          schema: null,
        },
        o,
      ),
    requestPasswordReset: (body: EmailBody, o?: RequestOptions) =>
      request<void>(
        {
          method: "POST",
          route: "POST /auth/password-reset/request",
          path: "/auth/password-reset/request",
          json: body,
          schema: null,
        },
        o,
      ),
    confirmPasswordReset: (
      body: PasswordResetConfirmBody,
      o?: RequestOptions,
    ) =>
      request<void>(
        {
          method: "POST",
          route: "POST /auth/password-reset/confirm",
          path: "/auth/password-reset/confirm",
          json: body,
          schema: null,
        },
        o,
      ),
    me: (o?: RequestOptions) =>
      request<AuthUserResponse>(
        {
          method: "GET",
          route: "GET /auth/me",
          path: "/auth/me",
          auth: true,
          schema: authUserResponseSchema,
        },
        o,
      ),
    async logout(): Promise<void> {
      await session.settle();
      const refreshToken = await options.tokenStore.getRefreshToken();
      await session.clear();
      if (refreshToken === null) return;
      try {
        await request<void>(
          {
            method: "POST",
            route: "POST /auth/logout",
            path: "/auth/logout",
            json: { refreshToken },
            schema: null,
          },
          { timeoutMs: LOGOUT_TIMEOUT_MS },
        );
      } catch {
        log("info", "auth.logout", { outcome: "server_unreachable" });
      }
    },
  };

  const listings = {
    list: (query: ListingsQuery = {}, o?: RequestOptions) =>
      request<ListingsPage>(
        {
          method: "GET",
          route: "GET /listings",
          path: "/listings",
          query: { ...query },
          schema: listingsPageSchema,
        },
        o,
      ),
    get: (id: string, o?: RequestOptions) =>
      request<ListingDetailResponse>(
        {
          method: "GET",
          route: "GET /listings/:id",
          path: `/listings/${segment(id)}`,
          schema: listingDetailResponseSchema,
        },
        o,
      ),
    cities: (o?: RequestOptions) =>
      request<CitiesResponse>(
        {
          method: "GET",
          route: "GET /listings/cities",
          path: "/listings/cities",
          schema: citiesResponseSchema,
        },
        o,
      ),
    create: (body: ListingBody, o?: RequestOptions) =>
      request<CreatedId>(
        {
          method: "POST",
          route: "POST /listings",
          path: "/listings",
          json: body,
          auth: true,
          schema: createdIdSchema,
        },
        o,
      ),
    update: (id: string, body: ListingBody, o?: RequestOptions) =>
      request<void>(
        {
          method: "PUT",
          route: "PUT /listings/:id",
          path: `/listings/${segment(id)}`,
          json: body,
          auth: true,
          schema: null,
        },
        o,
      ),
    delete: (id: string, o?: RequestOptions) =>
      request<void>(
        {
          method: "DELETE",
          route: "DELETE /listings/:id",
          path: `/listings/${segment(id)}`,
          auth: true,
          schema: null,
        },
        o,
      ),
    report: (id: string, body: ReportListingBody, o?: RequestOptions) =>
      request<void>(
        {
          method: "POST",
          route: "POST /listings/:id/reports",
          path: `/listings/${segment(id)}/reports`,
          json: body,
          auth: true,
          schema: null,
        },
        o,
      ),
  };

  const categories = {
    list: (o?: RequestOptions) =>
      request<CategoriesResponse>(
        {
          method: "GET",
          route: "GET /categories",
          path: "/categories",
          schema: categoriesResponseSchema,
        },
        o,
      ),
  };

  const users = {
    get: (id: string, o?: RequestOptions) =>
      request<PublicUserResponse>(
        {
          method: "GET",
          route: "GET /users/:id",
          path: `/users/${segment(id)}`,
          schema: publicUserResponseSchema,
        },
        o,
      ),
    updateMe: (body: UpdateProfileBody, o?: RequestOptions) =>
      request<PublicUserResponse>(
        {
          method: "PATCH",
          route: "PATCH /users/me",
          path: "/users/me",
          json: body,
          auth: true,
          schema: publicUserResponseSchema,
        },
        o,
      ),
    async deleteMe(o?: RequestOptions): Promise<void> {
      await request<void>(
        {
          method: "DELETE",
          route: "DELETE /users/me",
          path: "/users/me",
          auth: true,
          schema: null,
        },
        o,
      );
      await session.clear();
    },
    report: (id: string, body: ReportUserBody, o?: RequestOptions) =>
      request<void>(
        {
          method: "POST",
          route: "POST /users/:id/reports",
          path: `/users/${segment(id)}/reports`,
          json: body,
          auth: true,
          schema: null,
        },
        o,
      ),
  };

  const uploads = {
    upload: (file: UploadFile, o: UploadOptions = {}) =>
      request<UploadResponse>(
        {
          method: "POST",
          route: "POST /uploads",
          path: "/uploads",
          formData: createUploadFormData(file, o.fileName),
          auth: true,
          schema: uploadResponseSchema,
        },
        o,
      ),
    delete: (urls: readonly string[], o?: RequestOptions) =>
      request<void>(
        {
          method: "DELETE",
          route: "DELETE /uploads",
          path: "/uploads",
          json: { urls },
          auth: true,
          schema: null,
        },
        o,
      ),
  };

  const favorites = {
    list: (o?: RequestOptions) =>
      request<FavoriteIds>(
        {
          method: "GET",
          route: "GET /favorites",
          path: "/favorites",
          auth: true,
          schema: favoriteIdsSchema,
        },
        o,
      ),
    add: (listingId: string, o?: RequestOptions) =>
      request<void>(
        {
          method: "POST",
          route: "POST /favorites/:listingId",
          path: `/favorites/${segment(listingId)}`,
          auth: true,
          schema: null,
        },
        o,
      ),
    remove: (listingId: string, o?: RequestOptions) =>
      request<void>(
        {
          method: "DELETE",
          route: "DELETE /favorites/:listingId",
          path: `/favorites/${segment(listingId)}`,
          auth: true,
          schema: null,
        },
        o,
      ),
  };

  const threadPath = (listingId: string, otherId: string) =>
    `/messages/${segment(listingId)}/${segment(otherId)}`;

  const messages = {
    conversations: (o?: RequestOptions) =>
      request<ConversationsResponse>(
        {
          method: "GET",
          route: "GET /messages/conversations",
          path: "/messages/conversations",
          auth: true,
          schema: conversationsResponseSchema,
        },
        o,
      ),
    unread: (o?: RequestOptions) =>
      request<UnreadResponse>(
        {
          method: "GET",
          route: "GET /messages/unread",
          path: "/messages/unread",
          auth: true,
          schema: unreadResponseSchema,
        },
        o,
      ),
    thread: (
      listingId: string,
      otherId: string,
      o?: RequestOptions,
      query: ThreadQuery = {},
    ) =>
      request<MessagesResponse>(
        {
          method: "GET",
          route: "GET /messages/:listingId/:otherId",
          path: threadPath(listingId, otherId),
          query: { ...query },
          auth: true,
          schema: messagesResponseSchema,
        },
        o,
      ),
    send: (
      listingId: string,
      otherId: string,
      body: string,
      o?: RequestOptions,
    ) =>
      request<MessageResponse>(
        {
          method: "POST",
          route: "POST /messages/:listingId/:otherId",
          path: threadPath(listingId, otherId),
          json: { body },
          auth: true,
          schema: messageResponseSchema,
        },
        o,
      ),
    markRead: (listingId: string, otherId: string, o?: RequestOptions) =>
      request<void>(
        {
          method: "PATCH",
          route: "PATCH /messages/:listingId/:otherId/read",
          path: `${threadPath(listingId, otherId)}/read`,
          auth: true,
          schema: null,
        },
        o,
      ),
    deleteThread: (listingId: string, otherId: string, o?: RequestOptions) =>
      request<void>(
        {
          method: "DELETE",
          route: "DELETE /messages/:listingId/:otherId",
          path: threadPath(listingId, otherId),
          auth: true,
          schema: null,
        },
        o,
      ),
  };

  const blocks = {
    list: (o?: RequestOptions) =>
      request<BlockedUsersResponse>(
        {
          method: "GET",
          route: "GET /users/me/blocks",
          path: "/users/me/blocks",
          auth: true,
          schema: blockedUsersResponseSchema,
        },
        o,
      ),
    block: (userId: string, o?: RequestOptions) =>
      request<void>(
        {
          method: "POST",
          route: "POST /users/:id/block",
          path: `/users/${segment(userId)}/block`,
          auth: true,
          schema: null,
        },
        o,
      ),
    unblock: (userId: string, o?: RequestOptions) =>
      request<void>(
        {
          method: "DELETE",
          route: "DELETE /users/:id/block",
          path: `/users/${segment(userId)}/block`,
          auth: true,
          schema: null,
        },
        o,
      ),
  };

  const messageReports = {
    create: (messageId: string, body: ReportMessageBody, o?: RequestOptions) =>
      request<void>(
        {
          method: "POST",
          route: "POST /messages/:messageId/reports",
          path: `/messages/${segment(messageId)}/reports`,
          json: body,
          auth: true,
          schema: null,
        },
        o,
      ),
  };

  const admin = {
    users: (query: AdminUsersQuery = {}, o?: RequestOptions) =>
      request<AdminUsersResponse>(
        {
          method: "GET",
          route: "GET /admin/users",
          path: "/admin/users",
          query: { ...query },
          auth: true,
          schema: adminUsersResponseSchema,
        },
        o,
      ),
    searchUsers: (query: AdminUserSearchQuery, o?: RequestOptions) =>
      request<AdminUsersResponse>(
        {
          method: "GET",
          route: "GET /admin/users/search",
          path: "/admin/users/search",
          query: { ...query },
          auth: true,
          schema: adminUsersResponseSchema,
        },
        o,
      ),
    setUserRole: (userId: string, role: AssignableRole, o?: RequestOptions) =>
      request<PublicUserResponse>(
        {
          method: "PATCH",
          route: "PATCH /users/:id/role",
          path: `/users/${segment(userId)}/role`,
          json: { role },
          auth: true,
          schema: publicUserResponseSchema,
        },
        o,
      ),
    listingReports: (o?: RequestOptions) =>
      request<ListingReportGroupsResponse>(
        {
          method: "GET",
          route: "GET /admin/reports",
          path: "/admin/reports",
          auth: true,
          schema: listingReportGroupsResponseSchema,
        },
        o,
      ),
    listingReport: (listingId: string, o?: RequestOptions) =>
      request<ListingReportDetail>(
        {
          method: "GET",
          route: "GET /admin/reports/:listingId",
          path: `/admin/reports/${segment(listingId)}`,
          auth: true,
          schema: listingReportDetailSchema,
        },
        o,
      ),
    markListingReportsSeen: (listingId: string, o?: RequestOptions) =>
      request<void>(
        {
          method: "PATCH",
          route: "PATCH /admin/reports/:listingId/seen",
          path: `/admin/reports/${segment(listingId)}/seen`,
          auth: true,
          schema: null,
        },
        o,
      ),
    dismissListingReports: (listingId: string, o?: RequestOptions) =>
      request<void>(
        {
          method: "DELETE",
          route: "DELETE /admin/reports/:listingId",
          path: `/admin/reports/${segment(listingId)}`,
          auth: true,
          schema: null,
        },
        o,
      ),
    userReports: (o?: RequestOptions) =>
      request<UserReportGroupsResponse>(
        {
          method: "GET",
          route: "GET /admin/user-reports",
          path: "/admin/user-reports",
          auth: true,
          schema: userReportGroupsResponseSchema,
        },
        o,
      ),
    userReport: (userId: string, o?: RequestOptions) =>
      request<UserReportDetail>(
        {
          method: "GET",
          route: "GET /admin/user-reports/:reportedId",
          path: `/admin/user-reports/${segment(userId)}`,
          auth: true,
          schema: userReportDetailSchema,
        },
        o,
      ),
    markUserReportsSeen: (userId: string, o?: RequestOptions) =>
      request<void>(
        {
          method: "PATCH",
          route: "PATCH /admin/user-reports/:reportedId/seen",
          path: `/admin/user-reports/${segment(userId)}/seen`,
          auth: true,
          schema: null,
        },
        o,
      ),
    dismissUserReports: (userId: string, o?: RequestOptions) =>
      request<void>(
        {
          method: "DELETE",
          route: "DELETE /admin/user-reports/:reportedId",
          path: `/admin/user-reports/${segment(userId)}`,
          auth: true,
          schema: null,
        },
        o,
      ),
    messageReports: (o?: RequestOptions) =>
      request<MessageReportGroupsResponse>(
        {
          method: "GET",
          route: "GET /admin/message-reports",
          path: "/admin/message-reports",
          auth: true,
          schema: messageReportGroupsResponseSchema,
        },
        o,
      ),
    messageReport: (reportId: string, o?: RequestOptions) =>
      request<MessageReportDetail>(
        {
          method: "GET",
          route: "GET /admin/message-reports/:reportId",
          path: `/admin/message-reports/${segment(reportId)}`,
          auth: true,
          schema: messageReportDetailSchema,
        },
        o,
      ),
    markMessageReportsSeen: (reportId: string, o?: RequestOptions) =>
      request<void>(
        {
          method: "PATCH",
          route: "PATCH /admin/message-reports/:reportId/seen",
          path: `/admin/message-reports/${segment(reportId)}/seen`,
          auth: true,
          schema: null,
        },
        o,
      ),
    dismissMessageReports: (reportId: string, o?: RequestOptions) =>
      request<void>(
        {
          method: "DELETE",
          route: "DELETE /admin/message-reports/:reportId",
          path: `/admin/message-reports/${segment(reportId)}`,
          auth: true,
          schema: null,
        },
        o,
      ),
  };

  const config = {
    async get(o?: RequestOptions): Promise<ConfigResponse> {
      try {
        return await request<ConfigResponse>(
          {
            method: "GET",
            route: "GET /config",
            path: "/config",
            schema: configResponseSchema,
          },
          o,
        );
      } catch (error) {
        if (isHttpStatus(error, 404)) {
          return createDefaultConfig(options.configDefaults);
        }
        throw error;
      }
    },
  };

  const system = {
    health: (o?: RequestOptions) =>
      request<HealthResponse>(
        {
          method: "GET",
          route: "GET /health",
          path: "/health",
          schema: healthResponseSchema,
        },
        o,
      ),
    verifyTurnstile: (token: string, o?: RequestOptions) =>
      request<TurnstileVerifyResponse>(
        {
          method: "POST",
          route: "POST /turnstile/verify",
          path: "/turnstile/verify",
          json: { token },
          schema: turnstileVerifyResponseSchema,
        },
        o,
      ),
  };

  async function restoreSession(o?: RequestOptions): Promise<AuthUser | null> {
    const token = await session.getFreshAccessToken();
    if (token === null) return null;
    try {
      const { user } = await auth.me(o);
      return user;
    } catch (error) {
      if (isHttpStatus(error, 404)) {
        await session.clear();
        return null;
      }
      if (isHttpStatus(error, 401)) return null;
      throw error;
    }
  }

  return {
    auth,
    listings,
    categories,
    users,
    uploads,
    favorites,
    messages,
    blocks,
    messageReports,
    admin,
    config,
    system,
    restoreSession,
    getAccessToken: (): string | null => session.getAccessToken(),
    getAccessTokenExpiresAt: (): number | null =>
      session.getAccessTokenExpiresAt(),
    getFreshAccessToken: (o?: FreshTokenOptions): Promise<string | null> =>
      session.getFreshAccessToken(o),
    refreshAccessToken: (): Promise<string | null> => session.refresh(),
    setTokens: async (pair: TokenPair): Promise<void> =>
      session.setTokens(tokenPairSchema.parse(pair)),
    clearSession: (): Promise<void> => session.clear(),
  };
}

export type ApiClient = ReturnType<typeof createApiClient>;
