// @vitest-environment jsdom
// @vitest-environment-options {"url":"https://www.msn.com/en-gb"}

import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { scanDocument } from "../src/content/scanner";
import { clearProcessed, resetHiddenProtection, reveal, revealAll } from "../src/content/obfuscator";
import { getContentRoots } from "../src/content/msn";
import { f1RulePack } from "../src/rules/f1";
import { supportedSites } from "../src/shared/supportedSites";
import type { Settings } from "../src/shared/types";

function settings(sensitivity: Settings["catchUpMode"]["sensitivity"] = "balanced"): Settings {
  return { catchUpMode: { enabled: true, sensitivity }, enabledPacks: ["f1"], customTerms: [], trustedSites: [] };
}

function find(id: string): HTMLElement {
  for (const root of getContentRoots()) {
    const element = root.querySelector<HTMLElement>(`#${id}`);
    if (element) return element;
  }
  throw new Error(`Missing MSN fixture element: ${id}`);
}

function scan(root: ParentNode = document, value = settings()): void {
  scanDocument(value, [f1RulePack], root);
}

function setStory(card: HTMLElement, title: string, href: string): void {
  card.title = title;
  const link = card.shadowRoot!.querySelector<HTMLAnchorElement>("a")!;
  link.href = href;
  link.textContent = title;
}

describe("MSN support", () => {
  beforeEach(() => {
    revealAll();
    document.body.innerHTML = readFileSync("tests/fixtures/sites/msn/feed.html", "utf8");
    // jsdom does not parse declarative shadow roots; reproduce the browser's parsing.
    function hydrate(root: ParentNode): void {
      for (const template of root.querySelectorAll<HTMLTemplateElement>("template[shadowrootmode]")) {
        const host = template.parentElement!;
        const shadow = host.attachShadow({ mode: "open" });
        shadow.append(template.content);
        template.remove();
        hydrate(shadow);
      }
    }
    hydrate(document);
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({
      x: 0, y: 0, width: 300, height: 180, top: 0, right: 300, bottom: 180, left: 0,
      toJSON: () => ({})
    } as DOMRect);
  });

  it("keeps the seven v1.1.0 hosts required and both MSN hosts optional", () => {
    const manifest = JSON.parse(readFileSync("manifest.json", "utf8"));
    const required = [
      "www.google.com", "www.google.co.uk", "www.bbc.co.uk", "www.bbc.com",
      "www.youtube.com", "www.theguardian.com", "news.google.com"
    ].map(domain => `https://${domain}/*`);
    expect(manifest.permissions).toEqual(["storage", "alarms"]);
    expect(manifest.host_permissions).toEqual(required);
    expect(manifest.content_scripts.flatMap((script: { matches: string[] }) => script.matches)).toEqual(required);
    expect(manifest.optional_permissions).toEqual(["scripting"]);
    expect(manifest.optional_host_permissions).toEqual(["https://www.msn.com/*", "https://msn.com/*"]);
    expect(supportedSites.find(site => site.id === "msn")?.domains).toEqual(["www.msn.com", "msn.com"]);
  });

  it("hides whole story cards and individual digest rows across nested shadow roots", () => {
    scan();
    expect(find("spoiler-card").getAttribute("data-despoilerze-hidden")).toBe("true");
    expect(find("spoiler-row").getAttribute("data-despoilerze-hidden")).toBe("true");
    for (const id of ["safe-card", "unrelated-card", "safe-row", "digest", "feed-main", "nav-link"]) {
      expect(find(id).getAttribute("data-despoilerze-hidden"), id).toBeNull();
    }
    expect(document.body.getAttribute("data-despoilerze-hidden")).toBeNull();
    expect(find("spoiler-card").parentNode).toBe(find("safe-card").parentNode);
    expect(document.querySelectorAll("[data-despoilerze-shell]")).toHaveLength(0);
    expect((find("spoiler-card").getRootNode() as ShadowRoot).querySelector("#despoilerze-style")).not.toBeNull();
  });

  it("detects a headline that arrives inside a card before its outer title updates", () => {
    const card = find("safe-card");
    const link = card.shadowRoot!.querySelector<HTMLAnchorElement>("a")!;
    scan();
    link.textContent = "Hamilton wins the Formula 1 Grand Prix";
    scan(link);
    expect(card.getAttribute("data-despoilerze-hidden")).toBe("true");
  });

  it("keeps a deliberate reveal across rescans inside the card", () => {
    scan();
    const card = find("spoiler-card");
    reveal(card);
    const social = document.createElement("span");
    social.textContent = "99 Likes";
    card.append(social);
    scan(card.shadowRoot!);
    expect(card.getAttribute("data-despoilerze-hidden")).toBeNull();
    expect(card.getAttribute("data-despoilerze-revealed")).toBe("true");
    expect(find("spoiler-row").getAttribute("data-despoilerze-hidden")).toBe("true");
  });

  it("reveals every protected item inside shadow roots", () => {
    scan();
    revealAll();
    scan();
    for (const id of ["spoiler-card", "spoiler-row"]) {
      expect(find(id).getAttribute("data-despoilerze-hidden")).toBeNull();
      expect(find(id).getAttribute("data-despoilerze-revealed")).toBe("true");
    }
    expect(document.querySelectorAll("[data-despoilerze-detached-overlay]")).toHaveLength(0);
  });

  it("clears stale protection when a hidden card is reused for unrelated news", () => {
    scan();
    const card = find("spoiler-card");
    setStory(card, "Rail timetable changes announced for weekend services", "/en-gb/news/rail/ar-replacement");
    scan(card.shadowRoot!);
    expect(card.getAttribute("data-despoilerze-hidden")).toBeNull();
  });

  it("assesses a new story independently when a revealed card is reused", () => {
    scan();
    const card = find("spoiler-card");
    reveal(card);
    setStory(card, "Hamilton wins the Formula 1 Grand Prix", "/en-gb/sport/formula1/result/ar-new");
    scan(card);
    expect(card.getAttribute("data-despoilerze-hidden")).toBe("true");
    expect(card.getAttribute("data-despoilerze-revealed")).toBeNull();
  });

  it("reassesses shadow-root cards when sensitivity changes", () => {
    scan(document, settings("lockdown"));
    expect(find("safe-card").getAttribute("data-despoilerze-hidden")).toBe("true");
    resetHiddenProtection();
    clearProcessed();
    scan();
    expect(find("safe-card").getAttribute("data-despoilerze-hidden")).toBeNull();
    expect(find("spoiler-card").getAttribute("data-despoilerze-hidden")).toBe("true");
  });

  it.each(["www.msn.com", "msn.com"])("honours disabled filtering for %s", domain => {
    scan();
    resetHiddenProtection();
    clearProcessed();
    const disabled = settings();
    disabled.trustedSites = [domain];
    scan(document, disabled);
    expect(find("spoiler-card").getAttribute("data-despoilerze-hidden")).toBeNull();
    expect(find("spoiler-row").getAttribute("data-despoilerze-hidden")).toBeNull();
  });

  it("clears shadow-root protection when the session ends", () => {
    scan();
    resetHiddenProtection();
    clearProcessed();
    const disabled = settings();
    disabled.catchUpMode.enabled = false;
    scan(document, disabled);
    expect(find("spoiler-card").getAttribute("data-despoilerze-hidden")).toBeNull();
    expect(document.querySelectorAll("[data-despoilerze-detached-overlay]")).toHaveLength(0);
  });
});
