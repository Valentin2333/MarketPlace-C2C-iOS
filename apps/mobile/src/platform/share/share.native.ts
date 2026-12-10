import { Share } from "react-native";
import type { ShareLink } from "./share.types";

export const shareLink: ShareLink = async ({ url, title }) => {
  try {
    const result = await Share.share(
      title ? { url, title, message: title } : { url, message: url },
    );
    return result.action === Share.dismissedAction ? "dismissed" : "shared";
  } catch {
    return "failed";
  }
};
