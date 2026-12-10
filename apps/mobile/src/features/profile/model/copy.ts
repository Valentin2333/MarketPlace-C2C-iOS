export const SUPPORT_EMAIL = "support@marketplace.bg";
export const SUPPORT_MAILTO = `mailto:${SUPPORT_EMAIL}`;

export const profileCopy = {
  guestCard: "Log in or create an account to sell, message and save favorites.",
  unnamed: "Unnamed user",
  noCity: "No location set",
  loggedOut: "You're logged out.",
  loggedOutOffline:
    "You're logged out on this device. We couldn't reach the server, so other sessions may stay signed in.",
  logOutConfirm: "Log out?",
  logOutMessage: "You can log back in anytime.",
  profileUpdated: "Profile updated.",
  avatarUpdated: "Photo updated.",
  meFailed: "Couldn't refresh your profile. Showing what was loaded before.",
  offlineBanner: "You're offline. Showing what was loaded before.",
  offlineAction: "You're offline. Try again when you're connected.",
  moderation: "Moderation",
  moderationOpen: (count: string) => `Moderation, ${count} open`,
  updateAvailable: "A new version of MarketPlace is available.",
  changePasswordTitle: "Change password",
  changePasswordConfirm: (email: string) =>
    `We'll email a secure link to ${email} so you can set a new password.`,
  resetSent: "Check your email for a reset link.",
  deleteExplainer:
    "Deleting your account permanently removes your profile, listings, photos and messages right away. This can't be undone.",
  deleteAppleNote:
    "If you signed in with Apple, MarketPlace's access to your Apple ID is revoked too.",
  deleteConfirmLabel: "To confirm, type DELETE below. This can't be undone.",
  deleteConfirmWord: "DELETE",
  deleteFailed: `We couldn't delete your account. Please try again, or email ${SUPPORT_EMAIL}.`,
  accountDeleted: "Your account has been deleted.",
  discardTitle: "Discard changes?",
  discardMessage: "Your edits to your profile will be lost.",
  photoSource: "Change photo",
  takePhoto: "Take photo",
  choosePhoto: "Choose photo",
  cameraPrimer:
    "Take photos of your item. MarketPlace uses the camera only when you tap Take photo.",
  cameraDenied:
    "Camera access is off. Turn it on in Settings, or choose photos from your library instead.",
  genericError: "Something went wrong. Please try again.",
  photoFailed: "We couldn't upload your photo. Please try again.",
  photoTooLarge: "That photo is too large. Choose one under 5 MB.",
  photoUnsupported:
    "That file isn't a supported image. Choose a JPG, PNG or WebP photo.",
  cameraUnavailable:
    "The camera isn't available on this device. Choose a photo instead.",
  saveFailed: "We couldn't save your profile. Please try again.",
  editTitle: "Edit profile",
  cityHelper: "Optional. Buyers see this on your profile.",
} as const;
