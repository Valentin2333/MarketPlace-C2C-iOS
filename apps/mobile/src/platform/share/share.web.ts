import type { ShareLink, ShareOutcome } from "./share.types";

function isAbort(error: unknown): boolean {
  return error instanceof DOMException && error.name === "AbortError";
}

async function copy(url: string): Promise<ShareOutcome> {
  try {
    await navigator.clipboard.writeText(url);
    return "copied";
  } catch {
    return "failed";
  }
}

export const shareLink: ShareLink = async ({ url, title }) => {
  if (typeof navigator.share === "function") {
    try {
      await navigator.share(title ? { url, title } : { url });
      return "shared";
    } catch (error) {
      if (isAbort(error)) return "dismissed";
    }
  }
  return copy(url);
};
