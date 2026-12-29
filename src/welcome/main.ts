import { getAllRulePacks, getRulePackGroups } from "../rules";
import { obfuscate } from "../content/obfuscator";
import { syncExpiryAlarm, isCatchUpModeActive } from "../shared/expiry";
import { SETUP_DRAFT_KEY, SETUP_PENDING_KEY } from "../shared/onboarding";
import { describeSchedule, formatScheduleDateTime, getNextProtectionWindow } from "../shared/schedule";
import { cloneSchedule, scheduleForMode, schedulePresets } from "../shared/schedulePresets";
import { getSettings, saveSettings } from "../shared/storage";
import { supportedSites } from "../shared/supportedSites";
import type { ProtectionScheduleMode, Sensitivity, Settings } from "../shared/types";

let draft: Settings;
let step = 0;
let draftWrite: Promise<void> = Promise.resolve();
const form = element<HTMLFormElement>("setup-form");
const topicsStep = element("topics-step");
const protectionStep = element("protection-step");
const customTerms = element<HTMLTextAreaElement>("custom-terms");
const nextButton = element<HTMLButtonElement>("next");
const backButton = element<HTMLButtonElement>("back");
const errorMessage = element("setup-error");
const startInput = element<HTMLInputElement>("schedule-start");
const endInput = element<HTMLInputElement>("schedule-end");

void initialise().catch(() => {
  element("loading").textContent = "We couldn't load your setup. Please reload this tab to try again.";
});

async function initialise(): Promise<void> {
  const local = await chrome.storage.local.get([SETUP_PENDING_KEY, SETUP_DRAFT_KEY]);
  if (local[SETUP_PENDING_KEY] !== true) {
    draft = await getSettings();
    showReady();
    return;
  }

  draft = local[SETUP_DRAFT_KEY] ?? await getSettings();
  draft.catchUpMode.schedule ??= cloneSchedule(draft.catchUpMode.enabled ? schedulePresets.always : schedulePresets.paused);
  customTerms.value = draft.customTerms.join("\n");
  renderTopics();
  renderProtection();
  updateSelectionCount();
  form.noValidate = true;
  element("loading").hidden = true;
  form.hidden = false;

  customTerms.addEventListener("input", () => {
    draft.customTerms = customTerms.value.split("\n").map(term => term.trim()).filter(Boolean);
    updateSelectionCount();
    rememberDraft();
  });

  form.querySelectorAll<HTMLInputElement>("input[name='schedule']").forEach(input => {
    input.addEventListener("change", () => {
      draft.catchUpMode.schedule = scheduleForMode(input.value as ProtectionScheduleMode, draft.catchUpMode.schedule!);
      draft.catchUpMode.enabled = input.value !== "paused";
      delete draft.catchUpMode.override;
      delete draft.catchUpMode.expiresAtUtc;
      renderProtection();
      rememberDraft();
    });
  });
  form.querySelectorAll<HTMLInputElement>("input[name='sensitivity']").forEach(input => {
    input.addEventListener("change", () => {
      draft.catchUpMode.sensitivity = input.value as Sensitivity;
      rememberDraft();
    });
  });
  element("day-controls").querySelectorAll<HTMLInputElement>("input").forEach(input => {
    input.addEventListener("change", () => {
      draft.catchUpMode.schedule!.days = Array.from(element("day-controls").querySelectorAll<HTMLInputElement>("input:checked"), day => Number(day.value));
      renderProtection();
      rememberDraft();
    });
  });
  for (const input of [startInput, endInput]) {
    input.addEventListener("input", () => {
      draft.catchUpMode.schedule!.startTime = startInput.value;
      draft.catchUpMode.schedule!.endTime = endInput.value;
      renderScheduleSummary();
      rememberDraft();
    });
  }
  backButton.addEventListener("click", () => showStep(0));
  form.addEventListener("submit", event => {
    event.preventDefault();
    void advance();
  });
}

function renderTopics(): void {
  const groups = element("topic-groups");
  for (const group of getRulePackGroups()) {
    const details = document.createElement("details");
    details.className = "topic-group";
    details.open = group.packs.some(pack => draft.enabledPacks.includes(pack.id));
    const summary = document.createElement("summary");
    summary.append(group.label);
    const count = document.createElement("span");
    const refreshCount = () => {
      const selected = group.packs.filter(pack => draft.enabledPacks.includes(pack.id)).length;
      count.textContent = selected ? `${selected} selected` : `${group.packs.length} ${group.packs.length === 1 ? "topic" : "topics"}`;
    };
    refreshCount();
    summary.append(count);
    const list = document.createElement("div");
    list.className = "pack-list";
    for (const pack of group.packs) {
      const label = document.createElement("label");
      label.className = "pack-choice";
      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.checked = draft.enabledPacks.includes(pack.id);
      checkbox.value = pack.id;
      checkbox.addEventListener("change", () => {
        draft.enabledPacks = checkbox.checked
          ? [...draft.enabledPacks, pack.id]
          : draft.enabledPacks.filter(id => id !== pack.id);
        refreshCount();
        updateSelectionCount();
        rememberDraft();
      });
      const text = document.createElement("span");
      text.textContent = pack.label;
      label.append(checkbox, text);
      list.append(label);
    }
    details.append(summary, list);
    groups.append(details);
  }
}

function updateSelectionCount(): void {
  const count = draft.enabledPacks.length + draft.customTerms.length;
  element("selection-count").textContent = count ? `${count} ${count === 1 ? "topic or custom term" : "topics and custom terms"} selected` : "Choose at least one topic or add a custom term to continue.";
}

function renderProtection(): void {
  const schedule = draft.catchUpMode.schedule!;
  form.querySelectorAll<HTMLInputElement>("input[name='schedule']").forEach(input => {
    input.checked = input.value === schedule.mode;
  });
  form.querySelectorAll<HTMLInputElement>("input[name='sensitivity']").forEach(input => {
    input.checked = input.value === draft.catchUpMode.sensitivity;
  });
  element("day-controls").hidden = schedule.mode !== "custom";
  element("day-controls").querySelectorAll<HTMLInputElement>("input").forEach(input => {
    input.checked = schedule.days.includes(Number(input.value));
  });
  element("time-controls").hidden = schedule.mode !== "custom" && schedule.mode !== "daily";
  startInput.value = schedule.startTime;
  endInput.value = schedule.endTime;
  renderScheduleSummary();
}

function renderScheduleSummary(): void {
  const schedule = draft.catchUpMode.schedule!;
  element("schedule-summary").textContent = describeSchedule(schedule);
}

function rememberDraft(): void {
  errorMessage.hidden = true;
  const snapshot = structuredClone(draft);
  draftWrite = draftWrite.catch(() => {}).then(() => chrome.storage.local.set({ [SETUP_DRAFT_KEY]: snapshot }));
  void draftWrite.catch(() => {
    showError("We couldn't keep your setup choices. Leave this tab open and try again before closing it.");
  });
}

function showStep(next: number): void {
  step = next;
  topicsStep.hidden = step !== 0;
  protectionStep.hidden = step !== 1;
  backButton.hidden = step === 0;
  nextButton.textContent = step === 0 ? "Continue" : "Save setup";
  errorMessage.hidden = true;
  form.querySelectorAll(".steps li").forEach((item, index) => {
    if (index === step) item.setAttribute("aria-current", "step");
    else item.removeAttribute("aria-current");
  });
  element(step === 0 ? "topics-title" : "protection-title").focus();
}

async function advance(): Promise<void> {
  if (draft.enabledPacks.length === 0 && draft.customTerms.length === 0) {
    showStep(0);
    showError("Choose at least one topic or add a custom term so we know what to protect.");
    return;
  }
  if (step === 0) {
    showStep(1);
    return;
  }
  const schedule = draft.catchUpMode.schedule!;
  if (schedule.mode === "custom" && schedule.days.length === 0) {
    showError("Choose at least one day for your protection schedule.");
    return;
  }
  if ((schedule.mode === "custom" || schedule.mode === "daily") && (!startInput.value || !endInput.value)) {
    showError("Choose a start and end time for your protection schedule.");
    return;
  }

  form.inert = true;
  nextButton.textContent = "Saving…";
  errorMessage.hidden = true;
  try {
    // Apply the schedule chosen here rather than a previous temporary override.
    draft.catchUpMode.enabled = schedule.mode !== "paused";
    delete draft.catchUpMode.override;
    delete draft.catchUpMode.expiresAtUtc;
    rememberDraft();
    await draftWrite;
    await saveSettings(draft);
    await syncExpiryAlarm(draft);
    await chrome.storage.local.set({ [SETUP_PENDING_KEY]: false });
    await chrome.storage.local.remove(SETUP_DRAFT_KEY);
    showReady();
  } catch {
    showError("We couldn't finish saving your setup. Your choices are still here; please try Save setup again.");
    nextButton.textContent = "Save setup";
  } finally {
    form.inert = false;
  }
}

function showReady(): void {
  form.hidden = true;
  element("loading").hidden = true;
  element("ready-step").hidden = false;
  const active = isCatchUpModeActive(draft);
  const nextWindow = getNextProtectionWindow(draft);
  const nextStart = nextWindow ? formatScheduleDateTime(nextWindow.start) : "";
  element("ready-status").textContent = active
    ? "Protection is on now for your chosen topics on the supported sites below."
    : nextWindow
      ? `Protection is off now. Your next scheduled protection starts ${nextStart.charAt(0).toLowerCase()}${nextStart.slice(1)}. Use Protect now in the extension if you need it sooner.`
      : "Protection is paused. Choose Protect now in the extension when you want to start hiding spoilers.";
  const topics = getAllRulePacks().filter(pack => draft.enabledPacks.includes(pack.id)).map(pack => pack.label);
  element("ready-topics").textContent = [...topics, ...draft.customTerms].join(", ") || "No topics selected";
  element("ready-schedule").textContent = describeSchedule(draft.catchUpMode.schedule);
  element("ready-sensitivity").textContent = { balanced: "Balanced", lockdown: "Lockdown", gentle: "Gentle" }[draft.catchUpMode.sensitivity];
  const enabledSites = supportedSites.filter(site => site.domains.some(domain => !draft.trustedSites.some(trusted => domain === trusted || domain.endsWith(`.${trusted}`))));
  element("supported-sites").textContent = enabledSites.length
    ? `${enabledSites.map(site => site.label).join(", ")}. You can change site filtering in Manage protection.`
    : "All supported sites are currently excluded. Enable site filtering in Manage protection to hide spoilers.";
  obfuscate(element("demo-card"), {
    shouldHide: true, score: 0, packIds: [], reasons: ["Practice example — no real spoilers"], sensitivity: draft.catchUpMode.sensitivity
  });
  element("ready-title").focus();
}

function showError(message: string): void {
  errorMessage.textContent = message;
  errorMessage.hidden = false;
}

function element<T extends HTMLElement = HTMLElement>(id: string): T {
  const result = document.getElementById(id);
  if (!result) throw new Error(`Missing setup element: ${id}`);
  return result as T;
}
