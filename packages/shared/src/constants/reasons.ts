export interface ReasonOption<T extends string> {
  value: T;
  labelKey: string;
  defaultLabel: string;
}

export const LISTING_REPORT_REASONS = [
  "illegal",
  "scam",
  "inappropriate",
  "other",
] as const;
export type ListingReportReason = (typeof LISTING_REPORT_REASONS)[number];

export const LISTING_REPORT_REASON_OPTIONS: readonly ReasonOption<ListingReportReason>[] =
  [
    {
      value: "illegal",
      labelKey: "report.listing.illegal",
      defaultLabel: "Prohibited or illegal item",
    },
    {
      value: "scam",
      labelKey: "report.listing.scam",
      defaultLabel: "Scam or fraud",
    },
    {
      value: "inappropriate",
      labelKey: "report.listing.inappropriate",
      defaultLabel: "Inappropriate or offensive",
    },
    {
      value: "other",
      labelKey: "report.listing.other",
      defaultLabel: "Other",
    },
  ];

export const USER_REPORT_REASONS = [
  "harassment",
  "scam",
  "fake_profile",
  "other",
] as const;
export type UserReportReason = (typeof USER_REPORT_REASONS)[number];

export const USER_REPORT_REASON_OPTIONS: readonly ReasonOption<UserReportReason>[] =
  [
    {
      value: "harassment",
      labelKey: "report.user.harassment",
      defaultLabel: "Harassment or abusive behavior",
    },
    {
      value: "scam",
      labelKey: "report.user.scam",
      defaultLabel: "Scam or fraud",
    },
    {
      value: "fake_profile",
      labelKey: "report.user.fake_profile",
      defaultLabel: "Fake profile or impersonation",
    },
    {
      value: "other",
      labelKey: "report.user.other",
      defaultLabel: "Other",
    },
  ];
