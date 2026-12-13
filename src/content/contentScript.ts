import { activeTopicIds } from "../shared/topicPauses";
import { getRulePacks } from "../rules";
import type { Settings } from "../shared/types";
import { getSettings, isCatchUpModeActive } from "../shared/storage";
import { getScannerStatus } from "../shared/protectionState";
import { scanDocument } from "./scanner";
import { clearProcessed, queueDetachedOverlayUpdate, resetHiddenProtection, revealAll } from "./obfuscator";
import { isYouTubePage } from "./containerSelection";
import { YouTubeShortsTracker } from "./youtubeShorts";
import { getContentRoots, isMSNPage } from "./msn";

let settings: Settings | null = null;
let stopObserving: (() => void) | undefined;
let scanned = false;
let refresh: Promise<void>;
let scanQueued = false;
const pendingScanRoots = new Set<ParentNode>();
const shortsTracker = new YouTubeShortsTracker();

async function initialise(): Promise<void> {
  await refreshSettings();
  // A restored document may have missed a settings change while it was cached.
  window.addEventListener("pageshow", event => {
    if (event.persisted) refresh = refreshSettings().then(reportReady);
  });
  reportReady();
}

function reportReady(): void {
  // Wake the worker if document_idle ran after the tab finished loading.
  void chrome.runtime.sendMessage({ type: "DESPOILERZE_PAGE_READY" }).catch(() => {});
}

function observeDocumentChanges(): () => void {
  const observedRoots = new Map<ShadowRoot, MutationObserver>();
  const pendingDefinitions = new Set<string>();
  const customElementRegistry: CustomElementRegistry | null = window.customElements;
  const observerOptions: MutationObserverInit = {
    childList: true,
    characterData: true,
    subtree: true
  };
  if (isYouTubePage() || isMSNPage()) {
    observerOptions.attributes = true;
    observerOptions.attributeFilter = ["href", "aria-label", "title"];
    if (isMSNPage()) observerOptions.attributeFilter.push("id");
  }

  function observeMSNRoots(root: ParentNode): void {
    if (!settings || !isMSNPage()) return;
    for (const current of getContentRoots(root)) {
      if (current instanceof ShadowRoot && !observedRoots.has(current)) {
        const shadowObserver = new MutationObserver(handleMutations);
        observedRoots.set(current, shadowObserver);
        shadowObserver.observe(current, observerOptions);
        queueScan([current]);
      }
      // Lazy custom-element upgrades can attach a root without a light-DOM mutation.
      if (!customElementRegistry) continue;
      const undefinedElements = current.querySelectorAll(":not(:defined)");
      for (const element of [...(current instanceof Element ? [current] : []), ...undefinedElements]) {
        const name = element.localName;
        if (!name.includes("-") || customElementRegistry.get(name) || pendingDefinitions.has(name)) continue;
        pendingDefinitions.add(name);
        void customElementRegistry.whenDefined(name).then(() => observeMSNRoots(document));
      }
    }
  }

  function handleMutations(mutations: MutationRecord[]): void {
    // Feed changes can move or remove hidden cards without resizing them.
    queueDetachedOverlayUpdate();
    if (mutations.some(mutation => mutation.removedNodes.length > 0)) {
      for (const [root, shadowObserver] of observedRoots) {
        if (!root.host.isConnected) {
          shadowObserver.disconnect();
          observedRoots.delete(root);
        }
      }
    }
    for (const mutation of mutations) {
      for (const node of mutation.addedNodes) {
        if (node instanceof Element) observeMSNRoots(node);
      }
    }
    if (!settings || !isCatchUpModeActive(settings)) return;

    // Reassess a reused Shorts player before painting the replacement video.
    // Ordinary feed scans retain their existing debounce.
    const changedShorts = shortsTracker.update();
    if (changedShorts.length > 0) runScan(changedShorts);

    const changedRoots = new Set<ParentNode>();

    for (const mutation of mutations) {
      if (mutation.target instanceof Element || mutation.target instanceof ShadowRoot) {
        changedRoots.add(mutation.target);
      } else if (mutation.target.parentElement) {
        changedRoots.add(mutation.target.parentElement);
      }

      for (const node of Array.from(mutation.addedNodes)) {
        if (node instanceof Element || node instanceof DocumentFragment) {
          changedRoots.add(node);
        }
      }
    }

    if (changedRoots.size > 0) {
      queueScan(Array.from(changedRoots));
    }
  }

  const observer = new MutationObserver(handleMutations);
  observer.observe(document.body, observerOptions);
  observeMSNRoots(document);
  let poll: number | undefined;
  if (isMSNPage() && !customElementRegistry) {
    // Some content-script worlds expose no registry. Only newly found roots queue scans.
    poll = window.setInterval(() => {
      if (!document.hidden && settings && isCatchUpModeActive(settings)) observeMSNRoots(document);
    }, 1000);
  }

  if (isYouTubePage()) {
    window.addEventListener("popstate", () => runScan());
  }
  return () => {
    observer.disconnect();
    for (const shadowObserver of observedRoots.values()) shadowObserver.disconnect();
    window.clearInterval(poll);
    pendingScanRoots.clear();
  };
}

function runScan(roots: ParentNode[] = [document]): void {
  if (!settings || !isCatchUpModeActive(settings)) return;

  const rulePacks = getRulePacks(activeTopicIds(settings));
  for (const root of new Set([...shortsTracker.update(), ...roots])) {
    scanDocument(settings, rulePacks, root);
  }
}

function queueScan(roots: ParentNode[] = [document]): void {
  for (const root of roots) {
    pendingScanRoots.add(root);
  }

  if (scanQueued) return;
  scanQueued = true;

  window.setTimeout(() => {
    scanQueued = false;
    const queuedRoots = Array.from(pendingScanRoots);
    pendingScanRoots.clear();
    runScan(queuedRoots);
  }, 250);
}

function scanPage(): void {
  scanned = false;
  if (settings && getScannerStatus(settings, location.hostname) === "filtering") {
    runScan();
    scanned = true;
  }
}

function pageStatus() {
  if (!settings) return "unconfirmed";
  const state = getScannerStatus(settings, location.hostname);
  // A schedule or topic may have resumed before the alarm has rescanned this document.
  return state === "filtering" && !scanned ? "unconfirmed" : state;
}

async function refreshSettings(): Promise<void> {
  scanned = false;
  if (isMSNPage()) {
    const access = await chrome.runtime.sendMessage({ type: "DESPOILERZE_CHECK_MSN" }).catch(() => null);
    if (!access?.ok) {
      stopObserving?.();
      stopObserving = undefined;
      if (settings) {
        settings = null;
        resetHiddenProtection(false);
        clearProcessed();
      }
      return;
    }
  }
  settings = await getSettings();
  // Re-evaluate automatic hides without treating the change as a deliberate reveal.
  if (stopObserving) {
    resetHiddenProtection(getScannerStatus(settings, location.hostname) === "filtering");
    clearProcessed();
  } else {
    stopObserving = observeDocumentChanges();
  }
  scanPage();
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  const msnChanged = message?.type === "DESPOILERZE_MSN_CHANGED";
  if (message?.type === "DESPOILERZE_SETTINGS_CHANGED" || (msnChanged && isMSNPage())) {
    refresh = refresh.then(refreshSettings, refreshSettings);
  }

  if (msnChanged || message?.type === "DESPOILERZE_GET_PAGE_STATUS" || message?.type === "DESPOILERZE_SETTINGS_CHANGED") {
    void refresh.then(() => sendResponse({ status: pageStatus() }), () => sendResponse({ status: "unconfirmed" }));
    return true;
  }

  if (message?.type === "DESPOILERZE_REVEAL_ALL") {
    const available = pageStatus() === "filtering";
    if (available) revealAll();
    sendResponse({ ok: available });
  }
});

refresh = initialise();
