import { Share } from "react-native";

export type ShareOutcome = "shared" | "copied" | "failed";

export async function shareLink(
  url: string,
  title: string,
): Promise<ShareOutcome> {
  try {
    await Share.share({ url, message: url, title });
    return "shared";
  } catch {
    return "failed";
  }
}
