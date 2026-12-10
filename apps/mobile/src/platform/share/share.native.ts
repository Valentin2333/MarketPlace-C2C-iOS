import { Platform, Share } from "react-native";
import type { ShareLink, ShareLinkInput } from "./share.types";

export function shareContent({ url, title }: ShareLinkInput) {
  if (Platform.OS === "android") {
    return {
      title,
      message: title ? `${title}\n${url}` : url,
    };
  }
  return title ? { url, title, message: title } : { url, message: url };
}

export const shareLink: ShareLink = async (input) => {
  try {
    const result = await Share.share(shareContent(input));
    return result.action === Share.dismissedAction ? "dismissed" : "shared";
  } catch {
    return "failed";
  }
};
