import type { Href } from "expo-router";

export const INBOX_PATH = "/messages";

export function threadHref(listingId: string, otherId: string): Href {
  return `/messages/${listingId}/${otherId}` as Href;
}

export function listingHref(listingId: string): Href {
  return `/listings/${listingId}` as Href;
}

export function profileHref(userId: string): Href {
  return `/profile/${userId}` as Href;
}

export function reportUserHref(userId: string): Href {
  return `/report/user/${userId}` as Href;
}

export function reportMessageHref(
  messageId: string,
  listingId: string,
  otherId: string,
): Href {
  const query = new URLSearchParams({ listingId, otherId }).toString();
  return `/report/message/${messageId}?${query}` as Href;
}

export const browseHref = "/listings" as Href;
export const inboxHref = INBOX_PATH as Href;
