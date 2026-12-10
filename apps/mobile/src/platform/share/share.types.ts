export type ShareOutcome = "shared" | "copied" | "dismissed" | "failed";

export interface ShareLinkInput {
  url: string;
  title?: string;
}

export type ShareLink = (input: ShareLinkInput) => Promise<ShareOutcome>;
