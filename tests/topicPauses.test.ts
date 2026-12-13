import { describe, expect, it, vi } from "vitest";
import { activeTopicIds, clearExpiredTopicPauses, topicResumeDate } from "../src/shared/topicPauses";
import { syncExpiryAlarm } from "../src/shared/expiry";
import { getScannerStatus } from "../src/shared/protectionState";
import type { Settings } from "../src/shared/types";

function settings(): Settings {
  return {
    catchUpMode: { enabled: true, sensitivity: "balanced" },
    enabledPacks: ["f1", "tennis"], customTerms: [], trustedSites: [],
    pausedUntil: { f1: "2027-01-15" }
  };
}

describe("individual topic pauses", () => {
  it("resumes at local midnight without changing other selections", () => {
    const value = settings();
    expect(activeTopicIds(value, new Date(2027, 0, 14, 23, 59))).toEqual(["tennis"]);
    expect(activeTopicIds(value, new Date(2027, 0, 15))).toEqual(["f1", "tennis"]);
    clearExpiredTopicPauses(value, new Date(2027, 0, 15));
    expect(value.pausedUntil).toBeUndefined();
    expect(value.enabledPacks).toEqual(["f1", "tennis"]);
  });

  it("ignores invalid or absent dates and drops disabled topics", () => {
    const value = settings();
    value.pausedUntil = { f1: "2999-02-31", tennis: "invalid", cricket: "2999-01-01" };
    expect(activeTopicIds(value)).toEqual(value.enabledPacks);
    clearExpiredTopicPauses(value);
    expect(value.pausedUntil).toBeUndefined();
    expect(activeTopicIds(value)).toEqual(value.enabledPacks);
  });

  it("shows a paused icon only when nothing else is protected", () => {
    const value = settings();
    value.pausedUntil = { f1: "2999-01-01", tennis: "2999-01-02" };
    expect(getScannerStatus(value)).toBe("topicsPaused");
    value.customTerms.push("My team");
    expect(getScannerStatus(value)).toBe("filtering");
  });

  it("uses the earliest of independent dates and the usual alarm", async () => {
    const value = settings();
    value.pausedUntil = { f1: "2999-07-20", tennis: "2999-07-01" };
    const create = vi.fn();
    vi.stubGlobal("chrome", { alarms: { clear: vi.fn(), create } });
    try {
      const date = new Date(2999, 6, 1);
      expect(topicResumeDate(value, "tennis")).toEqual(date);
      await syncExpiryAlarm(value);
      expect(create).toHaveBeenLastCalledWith("despoilerze-expiry-check", { when: date.getTime() });
      value.catchUpMode.override = { state: "off", untilUtc: "2999-06-01T12:00:00Z" };
      await syncExpiryAlarm(value);
      expect(create).toHaveBeenLastCalledWith("despoilerze-expiry-check", { when: Date.UTC(2999, 5, 1, 12) });
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
