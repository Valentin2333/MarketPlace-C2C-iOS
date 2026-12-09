export const CURRENCY = "EUR";

export const PRICE_ON_REQUEST_KEY = "listing.priceOnRequest";
export const PRICE_ON_REQUEST_TEXT = "Price on request";

const FALLBACK_LOCALE = "en-US";

function numberFormat(
  locale: string,
  options: Intl.NumberFormatOptions,
): Intl.NumberFormat {
  try {
    return new Intl.NumberFormat(locale, options);
  } catch {
    return new Intl.NumberFormat(FALLBACK_LOCALE, options);
  }
}

export function formatPrice(
  amount: number | null | undefined,
  locale: string,
  priceOnRequest: string = PRICE_ON_REQUEST_TEXT,
): string {
  if (amount === null || amount === undefined || !Number.isFinite(amount)) {
    return priceOnRequest;
  }
  return numberFormat(locale, {
    style: "currency",
    currency: CURRENCY,
    maximumFractionDigits: 2,
  }).format(amount);
}
