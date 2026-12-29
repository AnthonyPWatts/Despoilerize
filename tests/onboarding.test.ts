import { beforeEach, describe, expect, it, vi } from "vitest";
import { prepareFirstInstall, SETUP_DRAFT_KEY, SETUP_PENDING_KEY, SETUP_PATH } from "../src/shared/onboarding";
import { SETTINGS_KEY } from "../src/shared/storage";
import type { Settings } from "../src/shared/types";

const syncGet = vi.fn();
const syncSet = vi.fn();
const localSet = vi.fn();
const createTab = vi.fn();

beforeEach(() => {
  vi.resetAllMocks();
  syncGet.mockResolvedValue({});
  syncSet.mockResolvedValue(undefined);
  localSet.mockResolvedValue(undefined);
  createTab.mockResolvedValue(undefined);
  vi.stubGlobal("chrome", {
    storage: { sync: { get: syncGet, set: syncSet }, local: { set: localSet } },
    runtime: { getURL: (path: string) => `chrome-extension://test/${path}` },
    tabs: { create: createTab }
  });
});

describe("first-install setup", () => {
  it("opens setup with no assumed topics and keeps protection paused until it is saved", async () => {
    await prepareFirstInstall("install");
    expect(syncSet).toHaveBeenCalledWith({
      [SETTINGS_KEY]: {
        catchUpMode: { enabled: false, sensitivity: "balanced", schedule: { mode: "paused", days: [], startTime: "00:00", endTime: "23:59" } },
        enabledPacks: [], customTerms: [], trustedSites: []
      }
    });
    expect(localSet).toHaveBeenCalledWith({
      [SETUP_PENDING_KEY]: true,
      [SETUP_DRAFT_KEY]: expect.objectContaining({
        enabledPacks: [],
        catchUpMode: expect.objectContaining({ enabled: true, schedule: expect.objectContaining({ mode: "always" }) })
      })
    });
    expect(createTab).toHaveBeenCalledWith({ url: `chrome-extension://test/${SETUP_PATH}` });
  });

  it("preserves synced settings for a returning user and offers them in setup", async () => {
    const saved: Settings = {
      catchUpMode: { enabled: true, sensitivity: "gentle", schedule: { mode: "custom", days: [2, 4], startTime: "18:00", endTime: "22:00" } },
      enabledPacks: ["nfl"], customTerms: ["My show"], trustedSites: ["www.bbc.co.uk"]
    };
    syncGet.mockResolvedValue({ [SETTINGS_KEY]: saved });
    await prepareFirstInstall("install");
    expect(syncSet).not.toHaveBeenCalled();
    expect(localSet).toHaveBeenCalledWith({ [SETUP_PENDING_KEY]: true, [SETUP_DRAFT_KEY]: saved });
  });

  it.each(["update", "chrome_update", "shared_module_update"])("leaves settings and tabs alone on %s", async reason => {
    await prepareFirstInstall(reason);
    expect(syncGet).not.toHaveBeenCalled();
    expect(syncSet).not.toHaveBeenCalled();
    expect(localSet).not.toHaveBeenCalled();
    expect(createTab).not.toHaveBeenCalled();
  });
});
