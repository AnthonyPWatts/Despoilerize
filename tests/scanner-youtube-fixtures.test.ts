// @vitest-environment jsdom
// @vitest-environment-options {"url":"https://www.youtube.com/results?search_query=f1+highlights"}

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { scanDocument } from "../src/content/scanner";
import { reveal } from "../src/content/obfuscator";
import { f1RulePack } from "../src/rules/f1";
import type { Settings } from "../src/shared/types";

function settings(sensitivity: Settings["catchUpMode"]["sensitivity"]): Settings {
  return {
    catchUpMode: {
      enabled: true,
      sensitivity
    },
    enabledPacks: ["f1"],
    customTerms: [],
    trustedSites: []
  };
}

function loadFixture(path: string): void {
  document.body.innerHTML = readFileSync(join(process.cwd(), "tests", "fixtures", "sites", path), "utf8");
}

describe("scanDocument YouTube fixtures", () => {
  beforeEach(() => {
    document.body.innerHTML = "";

    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({
      x: 0,
      y: 0,
      width: 720,
      height: 120,
      top: 0,
      right: 720,
      bottom: 120,
      left: 0,
      toJSON: () => ({})
    } as DOMRect);
  });

  it("hides a spoilery YouTube video result without hiding safe catch-up routes", () => {
    loadFixture("youtube/search-results-f1.html");

    scanDocument(settings("balanced"), [f1RulePack]);

    expect(document.getElementById("spoiler-video")?.getAttribute("data-despoilerze-hidden")).toBe("true");
    expect(document.getElementById("safe-video")?.getAttribute("data-despoilerze-hidden")).toBeNull();
    expect(document.getElementById("unrelated-video")?.getAttribute("data-despoilerze-hidden")).toBeNull();
  });

  it("hides a spoilery YouTube home grid item at the outer rich item", () => {
    loadFixture("youtube/home-grid-f1.html");

    scanDocument(settings("balanced"), [f1RulePack]);

    expect(document.getElementById("spoiler-rich-item")?.getAttribute("data-despoilerze-hidden")).toBe("true");
    expect(document.querySelector("ytd-rich-grid-media")?.getAttribute("data-despoilerze-hidden")).toBeNull();
    expect(document.getElementById("safe-rich-item")?.getAttribute("data-despoilerze-hidden")).toBeNull();
  });

  it("rescans a YouTube lockup when hydration replaces placeholder text", () => {
    document.body.innerHTML = `
      <ytd-rich-item-renderer id="reported-rich-item">
        <yt-lockup-view-model id="reported-lockup">
          <h3>
            <a class="yt-lockup-metadata-view-model__title" href="/watch?v=qualifying">
              <span id="reported-title">Loading video...</span>
            </a>
          </h3>
        </yt-lockup-view-model>
      </ytd-rich-item-renderer>`;

    const lockup = document.getElementById("reported-lockup")!;
    scanDocument(settings("lockdown"), [f1RulePack], lockup);
    expect(document.getElementById("reported-rich-item")?.getAttribute("data-despoilerze-hidden")).toBeNull();

    const title = document.getElementById("reported-title")!;
    title.textContent = "Qualifying Highlights | 2026 Dutch Grand Prix";

    scanDocument(settings("lockdown"), [f1RulePack], title);

    expect(document.getElementById("reported-rich-item")?.getAttribute("data-despoilerze-hidden")).toBe("true");
  });

  it("hides a spoilery YouTube watch recommendation at the compact renderer", () => {
    loadFixture("youtube/watch-recommendations-f1.html");

    scanDocument(settings("balanced"), [f1RulePack]);

    expect(document.getElementById("spoiler-compact-video")?.getAttribute("data-despoilerze-hidden")).toBe("true");
    expect(document.getElementById("motogp-compact-video")?.getAttribute("data-despoilerze-hidden")).toBeNull();
    expect(document.getElementById("safe-compact-video")?.getAttribute("data-despoilerze-hidden")).toBeNull();
  });

  it.each([
    ["balanced", "Best of WRC 2024 | Rally Crashes, Action and Raw Sound", "FIA World Rally Championship"],
    ["lockdown", "Women's 3000m Steeplechase | The Last Lap Changed Everything", "Sprint & Beyond"]
  ] as const)("ignores unrelated channel wording on a reused Home card in %s", (sensitivity, title, channel) => {
    document.body.innerHTML = `
      <ytd-rich-item-renderer>
        <yt-lockup-view-model>
          <h3><a href="/watch?v=race">Sprint results</a></h3>
          <span id="channel">FORMULA 1</span>
        </yt-lockup-view-model>
      </ytd-rich-item-renderer>`;
    const card = document.querySelector("ytd-rich-item-renderer")!;
    const link = card.querySelector("a")!;
    scanDocument(settings(sensitivity), [f1RulePack]);
    expect(card.getAttribute("data-despoilerze-hidden")).toBe("true");

    link.href = "/watch?v=unrelated";
    link.textContent = title;
    card.querySelector("#channel")!.textContent = channel;
    scanDocument(settings(sensitivity), [f1RulePack], card);
    expect(card.hasAttribute("data-despoilerze-hidden")).toBe(false);
    expect(document.querySelector(".despoilerze-overlay")).toBeNull();
  });

  it.each([
    "Why This Triple Jump Made Erika Saraceni Go Viral",
    "Mix – Electronic music"
  ])("clears stale F1 protection when a hidden home card changes to %s", title => {
    loadFixture("youtube/home-grid-f1.html");
    scanDocument(settings("balanced"), [f1RulePack]);
    const card = document.getElementById("spoiler-rich-item")!;
    const link = card.querySelector<HTMLAnchorElement>("a")!;
    expect(card.getAttribute("data-despoilerze-hidden")).toBe("true");

    link.href = "/watch?v=unrelated";
    link.textContent = title;
    scanDocument(settings("balanced"), [f1RulePack], link);

    expect(card.hasAttribute("data-despoilerze-hidden")).toBe(false);
    expect(card.classList.contains("despoilerze-blurred")).toBe(false);
    expect(card.hasAttribute("data-despoilerze-revealed")).toBe(false);
    expect(document.querySelector(".despoilerze-overlay")).toBeNull();
  });

  it("reassesses corrected card metadata even when the video link is unchanged", () => {
    loadFixture("youtube/home-grid-f1.html");
    scanDocument(settings("balanced"), [f1RulePack]);
    const card = document.getElementById("spoiler-rich-item")!;
    const link = card.querySelector("a")!;
    link.textContent = "Mix – Electronic music";

    scanDocument(settings("balanced"), [f1RulePack], link);

    expect(card.hasAttribute("data-despoilerze-hidden")).toBe(false);
  });

  it("clears stale protection when only a descendant's accessible label changes", () => {
    loadFixture("youtube/home-grid-f1.html");
    const card = document.getElementById("spoiler-rich-item")!;
    const link = card.querySelector("a")!;
    link.setAttribute("aria-label", link.textContent!);
    link.textContent = "Mix – Electronic music";
    scanDocument(settings("balanced"), [f1RulePack]);
    expect(card.getAttribute("data-despoilerze-hidden")).toBe("true");

    link.setAttribute("aria-label", "Mix – Electronic music");
    scanDocument(settings("balanced"), [f1RulePack], link);

    expect(card.hasAttribute("data-despoilerze-hidden")).toBe(false);
  });

  it("protects a different video reusing a revealed card with an identical title", () => {
    loadFixture("youtube/home-grid-f1.html");
    scanDocument(settings("balanced"), [f1RulePack]);
    const card = document.getElementById("spoiler-rich-item")!;
    const link = card.querySelector<HTMLAnchorElement>("a")!;
    reveal(card);
    link.href = "/watch?v=different-spoiler";

    scanDocument(settings("balanced"), [f1RulePack], link);

    expect(card.getAttribute("data-despoilerze-hidden")).toBe("true");
    expect(card.hasAttribute("data-despoilerze-revealed")).toBe(false);
  });

  it("preserves a deliberate reveal when the same video's metadata or URL parameters change", () => {
    loadFixture("youtube/home-grid-f1.html");
    scanDocument(settings("balanced"), [f1RulePack]);
    const card = document.getElementById("spoiler-rich-item")!;
    const link = card.querySelector<HTMLAnchorElement>("a")!;
    reveal(card);
    link.href = "/watch?v=spoiler&t=30";
    card.appendChild(document.createElement("span")).textContent = "1,001 views";

    scanDocument(settings("balanced"), [f1RulePack], card);

    expect(card.hasAttribute("data-despoilerze-hidden")).toBe(false);
    expect(card.getAttribute("data-despoilerze-revealed")).toBe("true");
  });

  it("hides a spoilery YouTube Shorts result at the reel item", () => {
    loadFixture("youtube/shorts-f1.html");

    scanDocument(settings("balanced"), [f1RulePack]);

    expect(document.getElementById("spoiler-short")?.getAttribute("data-despoilerze-hidden")).toBe("true");
    expect(document.getElementById("safe-short")?.getAttribute("data-despoilerze-hidden")).toBeNull();
  });
});
