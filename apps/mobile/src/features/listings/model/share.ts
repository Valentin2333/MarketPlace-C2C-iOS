import { env } from "@/config/env";
import { shareLink } from "@/platform/share";
import { showToast } from "@/ui";
import { listingsCopy } from "./copy";

export async function shareUrl(path: string, title: string): Promise<void> {
  const outcome = await shareLink({ url: `${env.webUrl}${path}`, title });
  if (outcome === "copied") showToast({ message: listingsCopy.linkCopied });
  if (outcome === "failed") {
    showToast({ message: listingsCopy.shareFailed, tone: "danger" });
  }
}
