const FALLBACK_LOCALE = "en-US";

export function deviceLocale(): string {
  try {
    return Intl.NumberFormat().resolvedOptions().locale || FALLBACK_LOCALE;
  } catch {
    return FALLBACK_LOCALE;
  }
}
