import type { Settings } from "./types";
import { getSettings, saveSettings, SETTINGS_KEY } from "./storage";
import { cloneSchedule, schedulePresets } from "./schedulePresets";

export const SETUP_PENDING_KEY = "despoilerze.setupPending";
export const SETUP_DRAFT_KEY = "despoilerze.setupDraft";
export const SETUP_PATH = "src/welcome/index.html";

export async function prepareFirstInstall(reason: string): Promise<void> {
  if (reason !== "install") return;

  const saved = await chrome.storage.sync.get(SETTINGS_KEY);
  let draft: Settings;
  if (saved[SETTINGS_KEY]) {
    // A returning user may already have settings synced from another browser.
    draft = await getSettings();
  } else {
    draft = {
      catchUpMode: {
        enabled: true,
        schedule: cloneSchedule(schedulePresets.always),
        sensitivity: "balanced"
      },
      enabledPacks: [],
      customTerms: [],
      trustedSites: []
    };
    await saveSettings({
      ...draft,
      catchUpMode: { ...draft.catchUpMode, enabled: false, schedule: cloneSchedule(schedulePresets.paused) }
    });
  }

  await chrome.storage.local.set({ [SETUP_PENDING_KEY]: true, [SETUP_DRAFT_KEY]: draft });
  await chrome.tabs.create({ url: chrome.runtime.getURL(SETUP_PATH) });
}

export async function isSetupPending(): Promise<boolean> {
  const result = await chrome.storage.local.get(SETUP_PENDING_KEY);
  return result[SETUP_PENDING_KEY] === true;
}

export async function openSetup(): Promise<void> {
  const url = chrome.runtime.getURL(SETUP_PATH);
  // Our own extension contexts can be found without permission to read tab URLs.
  const [context] = await chrome.runtime.getContexts?.({ contextTypes: [chrome.runtime.ContextType.TAB], documentUrls: [url] }) ?? [];
  if (context && context.tabId >= 0) {
    await chrome.tabs.update(context.tabId, { active: true });
    await chrome.windows.update(context.windowId, { focused: true });
    return;
  }
  await chrome.tabs.create({ url });
}
