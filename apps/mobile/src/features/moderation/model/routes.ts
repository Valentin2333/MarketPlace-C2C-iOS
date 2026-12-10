import type { Href } from "expo-router";

export type ReportKind = "listing" | "user" | "message";

export const SUPPORT_EMAIL = "support@marketplace.bg";

export const REPORT_PROBLEM_HREF = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent("Report a problem")}`;

export const BLOCKED_USERS_HREF = "/settings/blocked" as Href;

export const MODERATION_HREF = "/admin" as Href;

function toQuery(values: Record<string, string | undefined>): string {
  return Object.entries(values)
    .filter((entry): entry is [string, string] => entry[1] !== undefined)
    .map(([key, value]) => `${key}=${encodeURIComponent(value)}`)
    .join("&");
}

export function reportListingHref(listingId: string): Href {
  return `/report/listing/${encodeURIComponent(listingId)}` as Href;
}

export function reportUserHref(userId: string): Href {
  return `/report/user/${encodeURIComponent(userId)}` as Href;
}

export function reportMessageHref(
  messageId: string,
  context: { listingId: string; otherId: string },
): Href {
  const query = toQuery({
    listingId: context.listingId,
    otherId: context.otherId,
  });
  return `/report/message/${encodeURIComponent(messageId)}?${query}` as Href;
}

export type ModerationTab = "reports" | "users" | "messages";
export type UserScope = "all" | "reported" | "banned";

export function moderationHref(
  tab: ModerationTab = "reports",
  filter?: UserScope,
): Href {
  return `/admin?${toQuery({ tab, filter })}` as Href;
}

export function listingReportHref(listingId: string): Href {
  return `/admin/reports/${encodeURIComponent(listingId)}` as Href;
}

export function userReportHref(userId: string): Href {
  return `/admin/user-reports/${encodeURIComponent(userId)}` as Href;
}

export function messageReportHref(reportId: string): Href {
  return `/admin/message-reports/${encodeURIComponent(reportId)}` as Href;
}

export function listingHref(listingId: string): Href {
  return `/listings/${encodeURIComponent(listingId)}` as Href;
}

export function profileHref(userId: string): Href {
  return `/profile/${encodeURIComponent(userId)}` as Href;
}
