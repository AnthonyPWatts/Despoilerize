import { clearExpiredTopicPauses } from "../shared/topicPauses";
import { pageLabels, scannerReply, type PageStatus } from "../shared/pageStatus";
import { msnOrigins, supportedSites } from "../shared/supportedSites";
import { syncMsnAccess } from "./msnAccess";
import { getSettings, isCatchUpModeActive, saveSettings, SETTINGS_KEY } from "../shared/storage";
import { clearExpiredProtectionOverride, EXPIRY_ALARM_NAME, syncExpiryAlarm } from "../shared/expiry";

type ProtectionState = "enabled" | "disabled" | "paused";
const actionIconPaths: Record<ProtectionState, Record<number, string>> = {
  enabled: {
    16: "public/enabled-16.png",
    48: "public/enabled-48.png",
    128: "public/enabled-128.png"
  },
  disabled: {
    16: "public/disabled-16.png",
    48: "public/disabled-48.png",
    128: "public/disabled-128.png"
  },
  paused: {
    16: "public/paused-16.png",
    48: "public/paused-48.png",
    128: "public/paused-128.png"
  }
};

const actionIconData = new Map<ProtectionState, Promise<Record<number, ImageData>>>();

chrome.runtime.onInstalled.addListener(async () => {
  void syncMsnAccess().catch(reportMsnError);
  await reconcileExpiryState();
});

chrome.runtime.onStartup?.addListener(async () => {
  void syncMsnAccess().catch(reportMsnError);
  await reconcileExpiryState();
});

function reportMsnError(error: unknown): void {
  console.error("Could not update the MSN scanner registration", error);
}

function permissionsChanged(change: chrome.permissions.Permissions): void {
  if (!change.permissions?.includes("scripting") && !change.origins?.some(origin => msnOrigins.includes(origin))) return;
  // Already loaded documents must also stop scanning when their grant goes away.
  void syncMsnAccess().catch(reportMsnError).then(() => refreshActionState("DESPOILERZE_MSN_CHANGED"));
}

chrome.permissions.onAdded.addListener(permissionsChanged);
chrome.permissions.onRemoved.addListener(permissionsChanged);

chrome.alarms?.onAlarm.addListener(async alarm => {
  if (alarm.name !== EXPIRY_ALARM_NAME) return;

  await reconcileExpiryState();
});

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName !== "sync" || !changes[SETTINGS_KEY]) return;

  void refreshActionState();
  if (changes[SETTINGS_KEY].newValue) void syncExpiryAlarm(changes[SETTINGS_KEY].newValue);
});

// Only keep in-flight checks and open popups. Never cache a positive result by tab ID.
const checks = new Map<number, symbol>();
const popups = new Map<chrome.runtime.Port, number>();

chrome.runtime.onConnect.addListener(port => {
  if (port.name !== "page-status") return;
  port.onDisconnect.addListener(() => popups.delete(port));
  port.onMessage.addListener(({ tabId }) => {
    if (!Number.isInteger(tabId)) return;
    popups.set(port, tabId);
    void refreshTab(tabId);
  });
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type === "DESPOILERZE_SYNC_MSN") {
    void syncMsnAccess().then(origins => sendResponse({ origins }), () => sendResponse({ error: true }));
    return true;
  }
  if (message?.type === "DESPOILERZE_CHECK_MSN" && sender.origin && msnOrigins.includes(sender.origin + "/*")) {
    void chrome.permissions.contains({ permissions: ["scripting"], origins: [sender.origin + "/*"] })
      .then(ok => sendResponse({ ok }), () => sendResponse({ ok: false }));
    return true;
  }
  if (message?.type === "DESPOILERZE_PAGE_READY" && sender.frameId === 0 && sender.tab?.id != null) {
    // Probe the current top frame. A late notification may refer to the previous document.
    void refreshTab(sender.tab.id);
  }
});

chrome.tabs.onUpdated.addListener((tabId, change) => {
  if (change.status === "loading" || change.status === "complete") void refreshTab(tabId);
});
chrome.tabs.onActivated.addListener(({ tabId }) => void refreshTab(tabId));
chrome.tabs.onRemoved.addListener(tabId => checks.delete(tabId));

async function reconcileExpiryState(): Promise<void> {
  const settings = await getSettings();
  clearExpiredTopicPauses(settings);
  clearExpiredProtectionOverride(settings);

  if (!settings.catchUpMode.schedule && !isCatchUpModeActive(settings) && settings.catchUpMode.enabled) {
    settings.catchUpMode.enabled = false;
    settings.catchUpMode.expiresAtUtc = undefined;
  }

  await saveSettings(settings);
  await syncExpiryAlarm(settings);
  await refreshActionState();
}

async function refreshActionState(message = "DESPOILERZE_SETTINGS_CHANGED"): Promise<void> {
  const tabs = await chrome.tabs.query({});
  for (const tab of tabs) {
    if (tab.id != null) void refreshTab(tab.id, message);
  }
}

async function refreshTab(tabId: number, message?: string): Promise<void> {
  const check = Symbol();
  checks.set(tabId, check);
  const current = () => checks.get(tabId) === check;
  // Deliver settings even if a popup check supersedes this toolbar update.
  const update = message ? askScanner(tabId, message) : undefined;
  let timeout: ReturnType<typeof setTimeout> | undefined;

  try {
    const pending = new Promise<PageStatus>(resolve => {
      timeout = setTimeout(() => resolve("unconfirmed"), 1500);
    });
    await showStatus(tabId, "checking", current);
    if (!current()) return;
    const tab = await chrome.tabs.get(tabId);
    if (!current()) return;

    // A hidden URL can indicate a restricted page or withheld access. Never infer which.
    let status: PageStatus;
    if (tab.url && !isSupportedUrl(tab.url)) {
      status = "unsupported";
    } else if (tab.status === "loading") {
      // The outgoing document can still answer during navigation.
      status = await pending;
    } else {
      const reply = update ?? askScanner(tabId, "DESPOILERZE_GET_PAGE_STATUS");
      status = await Promise.race([reply, pending]);
    }
    await showStatus(tabId, status, current);
  } catch {
    // The tab can close between querying it and setting the action.
    if (current()) await showStatus(tabId, "unconfirmed", current).catch(() => {});
  } finally {
    clearTimeout(timeout);
    if (current()) checks.delete(tabId);
  }
}

async function askScanner(tabId: number, type: string): Promise<PageStatus> {
  try {
    const response = await chrome.tabs.sendMessage(tabId, { type }, { frameId: 0 });
    return scannerReply(response?.status);
  } catch {
    return "unconfirmed";
  }
}

function isSupportedUrl(url: string): boolean {
  const { protocol, hostname } = new URL(url);
  return protocol === "https:" && supportedSites.some(site => site.domains.includes(hostname));
}

async function showStatus(tabId: number, status: PageStatus, current: () => boolean): Promise<void> {
  const icon = status === "filtering" ? "enabled"
    : status === "siteDisabled" || status === "topicsPaused" ? "paused" : "disabled";
  const imageData = await getActionIconData(icon);
  if (!current()) return;

  for (const [port, watched] of popups) {
    if (watched !== tabId) continue;
    try {
      port.postMessage({ tabId, status });
    } catch {
      // The popup closed before its disconnect event arrived.
      popups.delete(port);
    }
  }
  await Promise.all([
    chrome.action.setTitle({ tabId, title: `DeSpoilerize · ${pageLabels[status]}` }),
    chrome.action.setIcon({ tabId, imageData })
  ]);
}

function getActionIconData(state: ProtectionState): Promise<Record<number, ImageData>> {
  const cached = actionIconData.get(state);
  if (cached) return cached;

  const loading = loadActionIconData(state);
  actionIconData.set(state, loading);
  return loading;
}

async function loadActionIconData(state: ProtectionState): Promise<Record<number, ImageData>> {
  const entries = await Promise.all(
    Object.entries(actionIconPaths[state]).map(async ([size, path]) => [
      Number(size),
      await loadImageData(path)
    ] as const)
  );

  return Object.fromEntries(entries) as Record<number, ImageData>;
}

async function loadImageData(path: string): Promise<ImageData> {
  const response = await fetch(chrome.runtime.getURL(path));
  if (!response.ok) {
    throw new Error(`Failed to load action icon ${path}: ${response.status}`);
  }

  const bitmap = await createImageBitmap(await response.blob());
  const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
  const context = canvas.getContext("2d");
  if (!context) {
    throw new Error(`Could not create canvas context for action icon ${path}`);
  }

  context.drawImage(bitmap, 0, 0);
  return context.getImageData(0, 0, bitmap.width, bitmap.height);
}
