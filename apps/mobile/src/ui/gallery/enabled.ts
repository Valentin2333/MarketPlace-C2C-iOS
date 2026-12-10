const galleryEnvironments = new Set(["local", "demo", "staging"]);

export function isGalleryEnabled(
  appEnv: string | undefined = process.env.EXPO_PUBLIC_APP_ENV,
): boolean {
  return galleryEnvironments.has(appEnv ?? "local");
}

export const galleryEnabled = isGalleryEnabled();
