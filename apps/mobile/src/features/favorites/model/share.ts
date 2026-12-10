import { env } from "@/config/env";
import { shareLink } from "@/platform/share";
import { showToast } from "@/ui";
import { favoritesCopy } from "./copy";

export async function shareListing(id: string, title: string): Promise<void> {
  const outcome = await shareLink({
    url: `${env.webUrl}/listings/${id}`,
    title,
  });
  if (outcome === "copied") showToast({ message: favoritesCopy.linkCopied });
  if (outcome === "failed") {
    showToast({ message: favoritesCopy.shareFailed, tone: "danger" });
  }
}
