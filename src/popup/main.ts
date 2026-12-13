import { pageLabels, type PageStatus } from "../shared/pageStatus";
import { activeTopicIds, topicResumeDate } from "../shared/topicPauses";
import type { ProtectionOverride, ProtectionScheduleMode, Settings } from "../shared/types";
import { getAllRulePacks } from "../rules";
import { getSettings, saveSettings, SETTINGS_KEY } from "../shared/storage";
import {
  endProtectionSession,
  getActiveProtectionOverride,
  getProtectionOverrideTransition,
  isCatchUpModeActive,
  syncExpiryAlarm
} from "../shared/expiry";
import {
  describeSchedule,
  formatScheduleDateTime,
  getNextProtectionTransition,
  getNextProtectionWindow
} from "../shared/schedule";
import { cloneSchedule, defaultSchedule } from "../shared/schedulePresets";

let settings: Settings;
let activeTabId: number | undefined;
let pageStatus: PageStatus = "checking";

const statusElement = mustGet<HTMLElement>("status");
const statusTextElement = mustGet<HTMLElement>("status-text");
const titleElement = mustGet<HTMLHeadingElement>("popup-title");
const toggleButton = mustGet<HTMLButtonElement>("toggle");
const caughtUpButton = mustGet<HTMLButtonElement>("caught-up");
const sessionStatusElement = mustGet<HTMLElement>("session-status");
const scheduleDescriptionElement = mustGet<HTMLElement>("schedule-description");
const sensitivitySummaryElement = mustGet<HTMLElement>("sensitivity-summary");
const packSummaryElement = mustGet<HTMLElement>("enabled-packs-summary");
const revealAllButton = mustGet<HTMLButtonElement>("reveal-all");
const optionsButton = mustGet<HTMLButtonElement>("open-options");
const nextProtectionElement = mustGet<HTMLElement>("next-protection");
const protectionEndsElement = mustGet<HTMLElement>("protection-ends");

void initialise();

async function initialise(): Promise<void> {
  renderTitle();
  settings = await getSettings();
  render();
  watchActivePage();

  toggleButton.addEventListener("click", () => {
    void update(toggleProtectionOverride);
  });

  caughtUpButton.addEventListener("click", () => {
    void update(endProtectionSession);
  });

  revealAllButton.addEventListener("click", () => {
    void revealAllOnPage();
  });

  optionsButton.addEventListener("click", () => {
    const section = pageStatus === "siteDisabled" ? "trusted-sites-title"
      : pageStatus === "topicsPaused" || pageStatus === "noTopics" ? "topics-title" : "";
    if (section) {
      void chrome.tabs.create({ url: chrome.runtime.getURL("src/options/index.html#" + section) });
    } else {
      void chrome.runtime.openOptionsPage();
    }
  });

  chrome.storage.onChanged.addListener(changes => {
    if (!changes[SETTINGS_KEY]) return;

    void getSettings().then(next => {
      settings = next;
      render();
    });
  });
}

function watchActivePage(): void {
  const port = chrome.runtime.connect({ name: "page-status" });
  let request = 0;
  async function checkActiveTab(): Promise<void> {
    const check = ++request;
    activeTabId = undefined;
    showPageStatus("checking");
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (check !== request) return;
    activeTabId = tab?.id;
    if (activeTabId == null) return showPageStatus("unconfirmed");
    port.postMessage({ tabId: activeTabId });
  }

  port.onMessage.addListener(({ tabId, status }) => {
    if (tabId !== activeTabId) return;
    showPageStatus(status);
    if (status !== "checking") render();
  });
  port.onDisconnect.addListener(() => {
    chrome.tabs.onActivated.removeListener(checkActiveTab);
    showPageStatus("unconfirmed");
  });
  chrome.tabs.onActivated.addListener(checkActiveTab);
  void checkActiveTab();
}

function showPageStatus(status: PageStatus): void {
  pageStatus = status;
  statusTextElement.textContent = pageLabels[status];
  statusElement.classList.toggle("on", status === "filtering");
  revealAllButton.disabled = status !== "filtering";
  const detail = mustGet<HTMLElement>("status-detail");
  detail.textContent = status === "unconfirmed"
    ? "Browser pages, including Edge’s new tab, aren’t covered. Reload after updates. For MSN, choose Allow MSN in Settings."
    : status === "unsupported" ? "See supported sites in settings." : "";
  detail.hidden = !detail.textContent;
  optionsButton.querySelector("span")!.textContent = status === "siteDisabled" ? "Manage sites"
    : status === "topicsPaused" || status === "noTopics" ? "Manage topics" : "Manage protection";
}

function renderTitle(): void {
  const title = `DeSpoilerize v${chrome.runtime.getManifest().version}`;
  titleElement.textContent = title;
  document.title = title;
}

function render(): void {
  const active = isCatchUpModeActive(settings);
  const schedule = currentSchedule();
  const override = getActiveProtectionOverride(settings);
  const overrideTransition = getProtectionOverrideTransition(settings);
  const nextWindow = getNextProtectionWindow(settings);
  const caughtUp = override?.reason === "caught-up";

  const activeIds = activeTopicIds(settings);
  const allPaused = !activeIds.length && settings.enabledPacks.length > 0 && !settings.customTerms.some(term => term.trim());
  mustGet<HTMLElement>("schedule-state").textContent = active ? "ON" : "OFF";

  toggleButton.querySelector("span:last-child")!.textContent = buttonText(active, override);
  caughtUpButton.disabled = !active;
  sessionStatusElement.textContent = caughtUp
    ? "You're caught up. This session has ended."
    : active
      ? "End this session when you've finished watching."
      : "There is no active protection session to end.";
  scheduleDescriptionElement.textContent = settings.catchUpMode.schedule
    ? scheduleDescription(schedule.mode, schedule, override)
    : "Manual protection";

  if (caughtUp) {
    const upcomingWindow = overrideTransition ? getNextProtectionWindow(settings, overrideTransition) : null;
    nextProtectionElement.textContent = overrideTransition
      ? formatScheduleDateTime(overrideTransition)
      : "Not scheduled";
    protectionEndsElement.textContent = upcomingWindow
      ? formatScheduleDateTime(upcomingWindow.end)
      : "Not scheduled";
    if (!overrideTransition) {
      sessionStatusElement.textContent += " Turn protection back on when you need it.";
    }
  } else if (override?.state === "on") {
    nextProtectionElement.textContent = "Active now";
    protectionEndsElement.textContent = overrideTransition
      ? formatScheduleDateTime(overrideTransition)
      : "When you return to schedule";
  } else if (override?.state === "off") {
    nextProtectionElement.textContent = overrideTransition
      ? `After ${formatScheduleDateTime(overrideTransition)}`
      : "When you return to schedule";
    protectionEndsElement.textContent = "Paused now";
  } else if (!settings.catchUpMode.schedule) {
    nextProtectionElement.textContent = active ? "Active now" : "Not scheduled";
    protectionEndsElement.textContent = active && settings.catchUpMode.expiresAtUtc
      ? formatScheduleDateTime(new Date(settings.catchUpMode.expiresAtUtc))
      : active ? "When paused" : "Not scheduled";
  } else if (nextWindow && schedule.mode !== "always") {
    nextProtectionElement.textContent = active ? "Active now" : formatScheduleDateTime(nextWindow.start);
    protectionEndsElement.textContent = formatScheduleDateTime(nextWindow.end);
  } else if (schedule.mode === "always") {
    nextProtectionElement.textContent = "Active now";
    protectionEndsElement.textContent = "When paused";
  } else {
    nextProtectionElement.textContent = "Not scheduled";
    protectionEndsElement.textContent = "Not scheduled";
  }

  if (allPaused) {
    caughtUpButton.disabled = true;
    sessionStatusElement.textContent = "Resume a topic early in settings.";
  }

  sensitivitySummaryElement.textContent = formatSensitivity(settings.catchUpMode.sensitivity);
  packSummaryElement.textContent = allPaused ? "None until topics resume" : describeEnabledPacks(activeIds);
  const pauses = getAllRulePacks().filter(pack => settings.enabledPacks.includes(pack.id)).flatMap(pack => {
    const date = topicResumeDate(settings, pack.id);
    return date ? [pack.label + " until " + date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })] : [];
  });
  const paused = mustGet<HTMLElement>("paused-topics");
  paused.hidden = pauses.length === 0;
  paused.textContent = pauses.length ? "Paused: " + pauses.join(", ") : "";
}

function currentSchedule() {
  return cloneSchedule(settings.catchUpMode.schedule ?? defaultSchedule);
}

function toggleProtectionOverride(draft: Settings): void {
  const override = getActiveProtectionOverride(settings);
  const active = isCatchUpModeActive(settings);

  if (override) {
    delete draft.catchUpMode.override;
    return;
  }

  if (!settings.catchUpMode.schedule) {
    draft.catchUpMode.enabled = !active;
    draft.catchUpMode.expiresAtUtc = undefined;
    return;
  }

  draft.catchUpMode.enabled = true;
  draft.catchUpMode.expiresAtUtc = undefined;
  draft.catchUpMode.override = active
    ? temporaryOverride("off", getNextProtectionTransition(settings))
    : temporaryOverride("on");
}

function describeEnabledPacks(enabledPackIds: string[]): string {
  const packs = getAllRulePacks().filter(pack => enabledPackIds.includes(pack.id));

  if (packs.length === 0) {
    return settings.customTerms.some(term => term.trim()) ? "Custom terms only" : "None selected";
  }

  if (packs.length <= 4) {
    return packs.map(pack => pack.label).join(", ");
  }

  const firstFew = packs.slice(0, 4).map(pack => pack.label).join(", ");
  return `${firstFew}, +${packs.length - 4} more`;
}

function formatScheduleMode(mode: ProtectionScheduleMode): string {
  if (mode === "weekend") return "Every weekend";
  if (mode === "daily") return "Daily";
  if (mode === "custom") return "Custom days";
  if (mode === "always") return "Always on";
  return "Paused";
}

function formatSensitivity(value: string): string {
  if (value === "gentle") return "Gentle";
  if (value === "balanced") return "Balanced";
  return "Lockdown";
}

function buttonText(active: boolean, override?: ProtectionOverride): string {
  if (override) return "Return to schedule";
  if (!settings.catchUpMode.schedule) return active ? "Stop protection" : "Start protection";
  return active ? "Pause protection" : "Protect now";
}

function scheduleDescription(
  mode: ProtectionScheduleMode,
  schedule: ReturnType<typeof currentSchedule>,
  override?: ProtectionOverride
): string {
  if (override?.reason === "caught-up") return "Caught up: saved schedule unchanged";
  if (override?.state === "on") return `Temporary override: ${formatScheduleMode(mode)} schedule unchanged`;
  if (override?.state === "off") return `Temporary pause: ${formatScheduleMode(mode)} schedule unchanged`;

  return `${formatScheduleMode(mode)}: ${describeSchedule(schedule)}`;
}

function temporaryOverride(state: ProtectionOverride["state"], until?: Date | null): ProtectionOverride {
  return {
    state,
    ...(until ? { untilUtc: until.toISOString() } : {})
  };
}

async function update(mutator: (draft: Settings) => void): Promise<void> {
  const next = structuredClone(settings);
  mutator(next);
  await saveSettings(next);
  await syncExpiryAlarm(next);
  settings = next;
  render();
}

async function revealAllOnPage(): Promise<void> {
  if (revealAllButton.disabled || activeTabId == null) return;
  const tabId = activeTabId;
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab?.id !== tabId || activeTabId !== tabId || revealAllButton.disabled) return;
  const response = await chrome.tabs.sendMessage(tabId, { type: "DESPOILERZE_REVEAL_ALL" }, { frameId: 0 })
    .catch(() => undefined);
  if (!response?.ok && activeTabId === tabId) showPageStatus("unconfirmed");
}

function mustGet<T extends HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (!element) {
    throw new Error(`Missing expected element #${id}`);
  }
  return element as T;
}
