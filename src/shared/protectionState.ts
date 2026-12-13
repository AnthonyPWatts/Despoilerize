import { activeTopicIds } from "./topicPauses";
import { isCatchUpModeActive } from "./expiry";
import { getRulePacks } from "../rules";
import type { ScannerStatus } from "./pageStatus";
import type { Settings } from "./types";

export function getScannerStatus(settings: Settings, hostname?: string): ScannerStatus {
  if (!isCatchUpModeActive(settings)) return "off";
  if (hostname && isTrustedHostname(settings, hostname)) return "siteDisabled";
  if (settings.customTerms.some(term => term.trim()) || getRulePacks(activeTopicIds(settings)).length) {
    return "filtering";
  }
  return getRulePacks(settings.enabledPacks).length ? "topicsPaused" : "noTopics";
}

export function isTrustedHostname(settings: Settings, hostname: string): boolean {
  const normalisedHostname = hostname.toLowerCase();
  return settings.trustedSites.some(site => {
    const normalisedSite = site.toLowerCase();
    return normalisedHostname === normalisedSite || normalisedHostname.endsWith(`.${normalisedSite}`);
  });
}
