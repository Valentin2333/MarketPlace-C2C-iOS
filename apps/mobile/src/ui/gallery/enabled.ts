export function isGalleryEnabled(
  dev: boolean = __DEV__,
  appEnv: string | undefined = process.env.EXPO_PUBLIC_APP_ENV,
): boolean {
  return dev || appEnv !== "production";
}

export const galleryEnabled = isGalleryEnabled();
