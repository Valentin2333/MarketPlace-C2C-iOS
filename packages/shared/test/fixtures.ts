export const ids = {
  user: "6f1c2d1e-8a7b-4c39-9d0e-1a2b3c4d5e6f",
  other: "0b9e8d7c-6a5f-4e3d-8c2b-1a0f9e8d7c6b",
  admin: "11111111-1111-1111-1111-111111111111",
  listing: "a3f5c9e2-4b1d-4e8f-9a7c-2d6e8f0b1c3a",
  image: "c7d9e1f3-5a2b-4c6d-8e0f-1a3b5c7d9e1f",
  message: "e2f4a6c8-1b3d-4f5a-9c7e-0d2f4a6c8e1b",
  report: "f9e8d7c6-b5a4-4392-8170-6f5e4d3c2b1a",
} as const;

export const timestamps = {
  created: "2026-12-09T10:00:00.000Z",
  read: "2026-12-09T10:05:30.123Z",
} as const;

export const authUser = {
  id: ids.user,
  email: "maria@example.com",
  name: "Maria",
  city: null,
  avatarUrl: null,
  role: "user",
  emailVerified: true,
};

export const authResponse = {
  user: authUser,
  accessToken: "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJ4In0.sig",
  refreshToken: "ab".repeat(48),
};

export const tokenPair = {
  accessToken: authResponse.accessToken,
  refreshToken: authResponse.refreshToken,
};

export const publicUser = {
  id: ids.other,
  name: null,
  city: "Sofia",
  avatarUrl: "https://pub-dummy.r2.dev/u/avatar.jpg",
  role: "banned",
};

export const listingSummary = {
  id: ids.listing,
  title: "Old bicycle",
  price: 120.5,
  city: "Sofia",
  created_at: timestamps.created,
  images: [
    { url: "https://pub-dummy.r2.dev/u/1.jpg", position: 0 },
    { url: "https://pub-dummy.r2.dev/u/2.jpg", position: 1 },
  ],
};

export const listingsPageFirst = {
  listings: [listingSummary, { ...listingSummary, price: null, images: [] }],
  total: 2,
};

export const listingsPageNext = { listings: [], total: null };

export const listingDetail = {
  id: ids.listing,
  title: "Old bicycle",
  description: "Barely used",
  price: 120,
  city: "Sofia",
  created_at: timestamps.created,
  categoryId: 3,
  category: { name: "Bikes" },
  seller: { id: ids.user, name: "Maria", avatarUrl: null },
  images: [
    { id: ids.image, url: "https://pub-dummy.r2.dev/u/1.jpg", position: 0 },
  ],
};

export const orphanListingDetail = {
  ...listingDetail,
  description: null,
  price: null,
  city: null,
  categoryId: null,
  category: null,
  seller: null,
  images: [],
};

export const categories = {
  categories: [{ id: 1, name: "Bikes", slug: "bikes" }],
};

export const message = {
  id: ids.message,
  sender_id: ids.user,
  receiver_id: ids.other,
  body: "Is it still available?",
  created_at: timestamps.created,
  read_at: null,
};

export const conversation = {
  listingId: ids.listing,
  otherId: ids.other,
  lastBody: "Is it still available?",
  lastAt: timestamps.created,
  lastFromMe: true,
  unread: 0,
  listing: { id: ids.listing, title: "Old bicycle", imageUrl: null },
  other: { id: ids.other, name: null, avatarUrl: null },
};

export const unread = {
  unread: [
    { listing_id: ids.listing, sender_id: ids.other },
    { listing_id: ids.listing, sender_id: ids.other },
  ],
};

export const adminUsers = {
  users: [
    { id: ids.user, email: "maria@example.com", role: "user", reported: true },
  ],
};

export const listingReportGroups = {
  reports: [
    {
      listingId: ids.listing,
      listingTitle: "Old bicycle",
      count: 2,
      unseenCount: 1,
      reasons: ["scam", "other"],
      lastReportedAt: timestamps.created,
    },
  ],
};

export const listingReportDetail = {
  listing: { id: ids.listing, title: "Old bicycle" },
  reports: [
    {
      id: ids.report,
      reason: "scam",
      created_at: timestamps.created,
      reporter_id: ids.other,
      reporter_email: "ivan@example.com",
      reporter_name: null,
    },
  ],
};

export const userReportGroups = {
  reports: [
    {
      reportedId: ids.other,
      reportedEmail: "ivan@example.com",
      reportedName: null,
      count: 1,
      unseenCount: 1,
      reasons: ["fake_profile"],
      lastReportedAt: timestamps.created,
    },
  ],
};

export const userReportDetail = {
  user: { id: ids.other, name: null },
  reports: [
    {
      id: ids.report,
      reason: "harassment",
      created_at: timestamps.created,
      reporter_id: ids.user,
      reporter_email: "maria@example.com",
      reporter_name: "Maria",
    },
  ],
};
