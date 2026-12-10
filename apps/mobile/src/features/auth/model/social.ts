export type AppleAvailability = { resolved: boolean; available: boolean };

export type SocialButtons = { ready: boolean; apple: boolean; google: boolean };

export function resolveSocialButtons(
  platform: string,
  apple: AppleAvailability,
  googleConfigured: boolean,
): SocialButtons {
  if (!apple.resolved) return { ready: false, apple: false, google: false };
  const showApple = apple.available;
  const showGoogle = googleConfigured && (platform !== "ios" || showApple);
  return { ready: true, apple: showApple, google: showGoogle };
}
