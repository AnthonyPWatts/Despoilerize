import { activeTopicIds } from "../shared/topicPauses";
import { getRulePacks } from "../rules";
import type { Settings } from "../shared/types";
import { getSettings, isCatchUpModeActive } from "../shared/storage";
import { getProtectionState } from "../shared/protectionState";
import { scanDocument } from "./scanner";
import { clearProcessed, queueDetachedOverlayUpdate, resetHiddenProtection, revealAll } from "./obfuscator";
import { isYouTubePage } from "./containerSelection";
import { YouTubeShortsTracker } from "./youtubeShorts";
import { getContentRoots, isMSNPage } from "./msn";

let settings: Settings | null = null;
let scanQueued = false;
const pendingScanRoots = new Set<ParentNode>();
const shortsTracker = new YouTubeShortsTracker();

async function initialise(): Promise<void> {
  settings = await getSettings();
  void updateActionIcon();

  observeDocumentChanges();

  if (!isCatchUpModeActive(settings)) {
    return;
  }

  runScan();
}

function observeDocumentChanges(): void {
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
    if (!isMSNPage()) return;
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
  if (isMSNPage() && !customElementRegistry) {
    // Some content-script worlds expose no registry. Only newly found roots queue scans.
    window.setInterval(() => {
      if (!document.hidden && settings && isCatchUpModeActive(settings)) observeMSNRoots(document);
    }, 1000);
  }

  if (isYouTubePage()) {
    window.addEventListener("popstate", () => runScan());
  }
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

async function updateActionIcon(): Promise<void> {
  if (!settings) return;

  const response = await chrome.runtime.sendMessage({
    type: "DESPOILERZE_PAGE_STATE_CHANGED",
    state: getProtectionState(settings, window.location.hostname)
  }).catch(() => {
    // The background service worker may be unavailable during extension reloads.
  });

  if (response?.ok === false) {
    console.warn(`DeSpoilerize could not update the action icon: ${response.error ?? "unknown error"}`);
  }
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  void (async () => {
    if (message?.type === "DESPOILERZE_SETTINGS_CHANGED") {
      settings = await getSettings();
      void updateActionIcon();
      // Re-evaluate automatic hides under the new policy without treating a
      // settings change as a deliberate reveal for the rest of the page session.
      resetHiddenProtection(getProtectionState(settings, window.location.hostname) === "enabled");
      clearProcessed();
      if (!isCatchUpModeActive(settings)) {
        sendResponse({ ok: true });
        return;
      }
      runScan();
      sendResponse({ ok: true });
      return;
    }

    if (message?.type === "DESPOILERZE_REVEAL_ALL") {
      revealAll();
      sendResponse({ ok: true });
      return;
    }

    sendResponse({ ok: false });
  })();

  return true;
});

void initialise();
