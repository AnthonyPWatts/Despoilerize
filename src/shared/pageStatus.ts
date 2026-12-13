export const pageLabels = {
  checking: "Checking this page…",
  unconfirmed: "Can’t confirm filtering",
  unsupported: "This page isn’t supported",
  filtering: "Filtering this page",
  off: "Protection is off",
  siteDisabled: "Filtering is off for this site",
  topicsPaused: "All topics paused",
  noTopics: "No topics selected"
} as const;

export type PageStatus = keyof typeof pageLabels;
export type ScannerStatus = Exclude<PageStatus, "checking" | "unconfirmed" | "unsupported">;

export function scannerReply(value: unknown): PageStatus {
  switch (value) {
    case "filtering":
    case "off":
    case "siteDisabled":
    case "topicsPaused":
    case "noTopics":
      return value;
    default:
      return "unconfirmed";
  }
}
