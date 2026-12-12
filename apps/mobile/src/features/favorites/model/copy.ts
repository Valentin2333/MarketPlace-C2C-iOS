export const favoritesCopy = {
  title: "Favorites",
  guestTitle: "Save listings you like",
  guestBody: "Log in to save and view your favorite listings.",
  logIn: "Log in",
  createAccount: "Create account",
  emptyTitle: "No favorites yet",
  emptyBody: "Tap the heart on any listing to save it here.",
  browse: "Browse listings",
  added: "Added to favorites.",
  removed: "Removed from favorites.",
  undo: "Undo",
  failed: "Couldn't update favorites.",
  gone: "This listing is no longer available. It may have been sold or removed.",
  offline: "You're offline. Try again when you're connected.",
  unavailable: (count: number) =>
    count === 1
      ? "1 saved listing is no longer available."
      : `${count} saved listings are no longer available.`,
  count: (count: number) =>
    count === 1 ? "1 saved listing" : `${count} saved listings`,
  removeUnavailable: "Remove unavailable",
  removedUnavailable: "Removed unavailable listings.",
  share: "Share",
  linkCopied: "Link copied.",
  shareFailed: "Couldn't share this listing.",
  favorite: "Add to favorites",
  unfavorite: "Remove from favorites",
} as const;
