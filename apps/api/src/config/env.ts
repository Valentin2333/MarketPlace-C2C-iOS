export function envString(name: string): string | undefined {
  const value = process.env[name]?.trim();
  return value ? value : undefined;
}

export function envList(name: string): string[] {
  const value = process.env[name];
  if (!value) return [];
  return value
    .split(",")
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
}

export function envFlag(name: string): boolean {
  return process.env[name]?.trim().toLowerCase() === "true";
}

export function envInt(name: string, fallback: number): number {
  const value = envString(name);
  if (value === undefined) return fallback;
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= 0 ? parsed : fallback;
}

export const features = {
  banEnforcement: (): boolean => envFlag("BAN_ENFORCEMENT_ENABLED"),
  userBlocking: (): boolean => envFlag("USER_BLOCKING_ENABLED"),
  messageReports: (): boolean => envFlag("MESSAGE_REPORTS_ENABLED"),
  contentFilter: (): boolean => envFlag("CONTENT_FILTER_ENABLED"),
  appleSignIn: (): boolean =>
    envFlag("APPLE_SIGN_IN_ENABLED") &&
    envList("APPLE_BUNDLE_IDS").length > 0 &&
    [
      "APPLE_TEAM_ID",
      "APPLE_KEY_ID",
      "APPLE_PRIVATE_KEY",
      "APPLE_CREDENTIALS_ENC_KEY",
    ].every((name) => envString(name) !== undefined),
  googleSignIn: (): boolean =>
    envList("GOOGLE_CLIENT_IDS").length > 0 ||
    envString("GOOGLE_CLIENT_ID") !== undefined,
};
