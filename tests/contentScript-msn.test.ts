// @vitest-environment jsdom
// @vitest-environment-options {"url":"https://www.msn.com/en-gb"}

import { afterEach, expect, it, vi } from "vitest";
import type { Settings } from "../src/shared/types";

const observers: MutationObserver[] = [];

afterEach(() => {
  for (const observer of observers) observer.disconnect();
  vi.clearAllTimers();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("discovers late MSN shadow roots when the content-script world has no custom-element registry", async () => {
  vi.useFakeTimers();
  const NativeMutationObserver = window.MutationObserver;
  vi.stubGlobal("MutationObserver", class extends NativeMutationObserver {
    constructor(callback: MutationCallback) {
      super(callback);
      observers.push(this);
    }
  });
  vi.stubGlobal("customElements", null);
  vi.spyOn(document, "hidden", "get").mockReturnValue(false);
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({
    x: 0, y: 0, width: 300, height: 180, top: 0, right: 300, bottom: 180, left: 0,
    toJSON: () => ({})
  } as DOMRect);
  const saved: Settings = {
    catchUpMode: { enabled: true, sensitivity: "balanced" },
    enabledPacks: ["f1"], customTerms: [], trustedSites: []
  };
  vi.stubGlobal("chrome", {
    storage: { sync: { get: vi.fn().mockResolvedValue({ "despoilerze.settings": saved }) } },
    runtime: {
      sendMessage: vi.fn().mockResolvedValue({ ok: true }),
      onMessage: { addListener: vi.fn() }
    }
  });
  document.body.innerHTML = "<entry-point></entry-point>";
  const feed = document.querySelector("entry-point")!.attachShadow({ mode: "open" });
  feed.innerHTML = "<cs-responsive-card role='article' title='Verstappen wins Formula 1 Grand Prix'></cs-responsive-card>";

  await import("../src/content/contentScript");
  await vi.dynamicImportSettled();
  expect(feed.querySelector("cs-responsive-card")?.getAttribute("data-despoilerze-hidden")).toBe("true");

  const lateFeed = document.createElement("msn-late-feed");
  feed.append(lateFeed);
  await vi.advanceTimersByTimeAsync(250);
  // Attaching this root does not produce a mutation in the observed parent.
  const lateRoot = lateFeed.attachShadow({ mode: "open" });
  lateRoot.innerHTML = "<cs-responsive-card role='article' title='Hamilton wins the Formula 1 Grand Prix'></cs-responsive-card>";
  await vi.advanceTimersByTimeAsync(1250);
  expect(lateRoot.querySelector("cs-responsive-card")?.getAttribute("data-despoilerze-hidden")).toBe("true");
});
