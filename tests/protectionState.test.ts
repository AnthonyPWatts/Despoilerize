import { describe, expect, it } from "vitest";
import { getScannerStatus, isTrustedHostname } from "../src/shared/protectionState";
import type { Settings } from "../src/shared/types";

function settings(enabled = true, trustedSites: string[] = []): Settings {
  return {
    catchUpMode: {
      enabled,
      sensitivity: "balanced"
    },
    enabledPacks: ["f1"],
    customTerms: [],
    trustedSites
  };
}

describe("protection state", () => {
  it("reports the scanner state when Catch-up Mode is off", () => {
    expect(getScannerStatus(settings(false), "www.bbc.co.uk")).toBe("off");
  });

  it("reports the scanner state when Catch-up Mode protects the page", () => {
    expect(getScannerStatus(settings(true), "www.bbc.co.uk")).toBe("filtering");
  });

  it("reports the scanner state for trusted sites", () => {
    expect(getScannerStatus(settings(true, ["f1tv.formula1.com"]), "f1tv.formula1.com")).toBe("siteDisabled");
  });
});

describe("scanner readiness", () => {
  it("requires a usable topic or a custom term", () => {
    const value = settings();
    value.enabledPacks = ["retired-topic"];
    value.customTerms = [" "];
    expect(getScannerStatus(value)).toBe("noTopics");
    value.enabledPacks = [];
    value.customTerms = ["My team"];
    expect(getScannerStatus(value)).toBe("filtering");
  });

  it("keeps filtering when one selected topic is paused", () => {
    const value = settings();
    value.enabledPacks.push("tennis");
    value.pausedUntil = { f1: "2999-01-01" };
    expect(getScannerStatus(value)).toBe("filtering");
  });
});

describe("trusted hostnames", () => {
  it("matches exact trusted hostnames", () => {
    expect(isTrustedHostname(settings(true, ["example.com"]), "example.com")).toBe(true);
  });

  it("matches subdomains of trusted hostnames", () => {
    expect(isTrustedHostname(settings(true, ["example.com"]), "www.example.com")).toBe(true);
  });

  it("does not match sibling domains", () => {
    expect(isTrustedHostname(settings(true, ["example.com"]), "notexample.com")).toBe(false);
  });
});
