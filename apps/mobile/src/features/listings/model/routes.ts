import type { Href } from "expo-router";

export const routes = {
  browse: "/listings" as Href,
  filters: "/listings/filters" as Href,
  ownProfile: "/profile" as Href,
  listing: (id: string) => `/listings/${id}` as Href,
  listingWithFavorite: (id: string) => `/listings/${id}?favorite=1`,
  photos: (id: string, index: number) =>
    `/listings/${id}/photos?index=${index}` as Href,
  edit: (id: string) => `/listings/${id}/edit` as Href,
  reportListing: (id: string) => `/report/listing/${id}` as Href,
  reportUser: (id: string) => `/report/user/${id}` as Href,
  thread: (listingId: string, otherId: string) =>
    `/messages/${listingId}/${otherId}` as Href,
  profile: (id: string) => `/profile/${id}` as Href,
  userListings: (id: string) => `/profile/${id}/listings` as Href,
} as const;
