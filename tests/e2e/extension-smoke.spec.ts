import { chromium, expect, test, type BrowserContext, type Page } from "@playwright/test";
import { cp, mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { Settings } from "../../src/shared/types";

const extensionPath = resolve("dist");
const settingsKey = "despoilerze.settings";
const manifest = JSON.parse(await readFile("manifest.json", "utf8")) as { version: string };

type ExtensionHarness = {
  context: BrowserContext;
  extensionId: string;
  extensionPage: Page;
};

type PlaywrightApi = {
  chromium: {
    launchPersistentContext: typeof chromium.launchPersistentContext;
  };
};

test("sets protection schedules and sensitivity from options", async ({ browserName, playwright }) => {
  test.skip(browserName !== "chromium", "Chrome extensions can only be loaded in Chromium.");

  const harness = await launchExtension(playwright);

  try {
    const options = await harness.context.newPage();
    await options.goto(extensionUrl(harness.extensionId, "src/options/index.html"));

    await expect(options.getByRole("heading", { name: "DeSpoilerize Settings" })).toBeVisible();
    await expect(options.getByRole("radio", { name: /Every weekend/i })).toHaveAttribute("aria-checked", "true");

    await options.getByRole("radio", { name: /Always on/i }).click();
    await expect(options.locator("#autosave-status")).toHaveText("Saved.");

    const alwaysOnSettings = await readSettings(harness.extensionPage);
    expect(alwaysOnSettings.catchUpMode.schedule?.mode).toBe("always");

    const popup = await harness.context.newPage();
    await popup.goto(extensionUrl(harness.extensionId, "src/popup/index.html"));
    await expect(popup.getByRole("heading", { name: `DeSpoilerize v${manifest.version}` })).toBeVisible();
    await expect(popup.locator("#schedule-description")).toContainText("Always on");
    await expect(popup.locator("#schedule-state")).toHaveText("ON");

    await options.getByRole("radio", { name: /Paused/i }).click();
    await expect(options.locator("#autosave-status")).toHaveText("Saved.");
    await expect(popup.locator("#schedule-state")).toHaveText("OFF");

    const pausedSettings = await readSettings(harness.extensionPage);
    expect(pausedSettings.catchUpMode.schedule?.mode).toBe("paused");

    await options.locator("#sensitivity").selectOption("balanced");
    await expect(options.locator("#autosave-status")).toHaveText("Saved.");

    const sensitivitySettings = await readSettings(harness.extensionPage);
    expect(sensitivitySettings.catchUpMode.sensitivity).toBe("balanced");
  } finally {
    await harness.context.close();
  }
});

// This shape matches the published v0.5.4 settings, before override.reason existed.
for (const state of ["on", "off"] as const) {
  test(`preserves v0.5.4 settings and an existing ${state} override when selecting a new pack`, async ({ playwright }) => {
    const harness = await launchExtension(playwright);
    try {
      const saved: Settings = {
        catchUpMode: {
          enabled: true,
          schedule: { mode: "custom", days: [1, 3, 5], startTime: "19:00", endTime: "23:00" },
          sensitivity: "balanced",
          override: { state, untilUtc: new Date(Date.now() + 3_600_000).toISOString() }
        },
        enabledPacks: ["f1", "world-cup-2026"],
        customTerms: ["My local team"],
        trustedSites: ["www.youtube.com"]
      };
      await writeSettings(harness.extensionPage, saved);
      const options = await harness.context.newPage();
      await options.goto(extensionUrl(harness.extensionId, "src/options/index.html"));
      await expect(options.locator("#sensitivity")).toHaveValue("balanced");
      await expect(options.locator("#custom-terms")).toHaveValue("My local team");
      await expect(options.locator("input[data-pack-id='f1']")).toBeChecked();
      await expect(options.locator("input[data-pack-id='world-cup-2026']")).toBeChecked();
      await expect(options.locator("input[data-pack-id='big-brother']")).not.toBeChecked();
      await expect(options.locator("input[data-pack-id='the-traitors']")).not.toBeChecked();
      await expect(options.locator("#trusted-sites-count")).toHaveText("1 disabled");
      expect(await readSettings(harness.extensionPage)).toEqual(saved);

      const popup = await harness.context.newPage();
      await popup.goto(extensionUrl(harness.extensionId, "src/popup/index.html"));
      await expect(popup.locator("#schedule-state")).toHaveText(`${state.toUpperCase()}`);
      await options.getByRole("button", { name: "Expand all" }).click();
      await options.locator("input[data-pack-id='big-brother']").check();
      const expected = { ...saved, enabledPacks: [...saved.enabledPacks, "big-brother"] };
      await expect.poll(() => readSettings(harness.extensionPage)).toEqual(expected);
      await options.reload();
      await expect(options.locator("input[data-pack-id='big-brother']")).toBeChecked();
      await expect(popup.locator("#schedule-state")).toHaveText(`${state.toUpperCase()}`);
      expect(await readSettings(harness.extensionPage)).toEqual(expected);
    } finally {
      await harness.context.close();
    }
  });
}

test("popup protects now without replacing the saved schedule", async ({ browserName, playwright }) => {
  test.skip(browserName !== "chromium", "Chrome extensions can only be loaded in Chromium.");

  const harness = await launchExtension(playwright);

  try {
    const inactiveDay = (new Date().getDay() + 1) % 7;
    await writeSettings(harness.extensionPage, {
      catchUpMode: {
        enabled: true,
        schedule: {
          mode: "custom",
          days: [inactiveDay],
          startTime: "00:00",
          endTime: "23:59"
        },
        sensitivity: "lockdown"
      },
      enabledPacks: ["f1"],
      customTerms: [],
      trustedSites: []
    });

    const popup = await harness.context.newPage();
    await popup.goto(extensionUrl(harness.extensionId, "src/popup/index.html"));
    await expect(popup.locator("#schedule-state")).toHaveText("OFF");

    await popup.getByRole("button", { name: "Protect now" }).click();
    await expect(popup.locator("#schedule-state")).toHaveText("ON");
    await expect(popup.getByRole("button", { name: "Return to schedule" })).toBeVisible();

    const overrideSettings = await readSettings(harness.extensionPage);
    expect(overrideSettings.catchUpMode.schedule?.mode).toBe("custom");
    expect(overrideSettings.catchUpMode.override?.state).toBe("on");

    await popup.getByRole("button", { name: "Return to schedule" }).click();
    await expect(popup.locator("#schedule-state")).toHaveText("OFF");

    const restoredSettings = await readSettings(harness.extensionPage);
    expect(restoredSettings.catchUpMode.schedule?.mode).toBe("custom");
    expect(restoredSettings.catchUpMode.override).toBeUndefined();
  } finally {
    await harness.context.close();
  }
});

for (const surface of ["popup", "options"] as const) {
  test(`${surface} ends the current session when I'm caught up`, async ({ browserName, playwright }, testInfo) => {
    test.skip(browserName !== "chromium", "Chrome extensions can only be loaded in Chromium.");
    const harness = await launchExtension(playwright);

    try {
      const saved: Settings = {
        catchUpMode: {
          enabled: true,
          schedule: { mode: "daily", days: [0, 1, 2, 3, 4, 5, 6], startTime: "00:00", endTime: "23:59" },
          sensitivity: "balanced"
        },
        enabledPacks: ["world-cup-2026"],
        customTerms: [],
        trustedSites: []
      };
      await writeSettings(harness.extensionPage, saved);
      const page = await harness.context.newPage();
      await page.route("https://www.bbc.co.uk/sport", route => route.fulfill({
        contentType: "text/html",
        body: bbcFixtureHtml()
      }));
      await page.goto("https://www.bbc.co.uk/sport", { waitUntil: "domcontentloaded" });
      await expect(page.locator("[data-despoilerze-hidden='true']")).toHaveCount(1);

      const options = await harness.context.newPage();
      await options.goto(extensionUrl(harness.extensionId, "src/options/index.html"));
      const popup = await harness.context.newPage();
      await popup.setViewportSize({ width: 380, height: 600 });
      await popup.goto(extensionUrl(harness.extensionId, "src/popup/index.html"));
      const control = surface === "popup" ? popup : options;
      await control.getByRole("button", { name: "I'm caught up", exact: true }).click();

      await expect(popup.locator("#schedule-state")).toHaveText("OFF");
      await expect(popup.locator("#next-protection")).toHaveText("Tomorrow at 00:00");
      await expect(popup.locator("#protection-ends")).toHaveText("Tomorrow at 23:59");
      await expect(options.locator("#protection-ends")).toHaveText("Tomorrow at 23:59");
      await expect(options.locator("#next-protection")).toHaveText("Tomorrow at 00:00");
      await expect(options.getByRole("radio", { name: /Daily/ })).toHaveAttribute("aria-checked", "true");
      await expect(page.locator("[data-despoilerze-hidden='true']")).toHaveCount(0);

      const ended = await readSettings(harness.extensionPage);
      expect(ended.catchUpMode.schedule).toEqual(saved.catchUpMode.schedule);
      expect(ended.catchUpMode.enabled).toBe(true);
      expect(ended.catchUpMode.override?.reason).toBe("caught-up");
      await expect.poll(() => harness.extensionPage.evaluate(async () => {
        return (await chrome.alarms.get("despoilerze-expiry-check"))?.scheduledTime;
      })).toBe(new Date(ended.catchUpMode.override!.untilUtc!).getTime());

      // An options page already open during a popup action must retain that action on autosave.
      await options.locator("#sensitivity").selectOption("gentle");
      await expect(options.locator("#autosave-status")).toHaveText("Saved.");
      expect((await readSettings(harness.extensionPage)).catchUpMode.override).toEqual(ended.catchUpMode.override);
      await popup.reload();
      await expect(popup.locator("#schedule-state")).toHaveText("OFF");
      await expect(popup.locator("#session-status")).toContainText("You're caught up");
      await popup.screenshot({ path: testInfo.outputPath("caught-up-popup.png"), fullPage: true });
      await options.locator(".schedule-panel").screenshot({ path: testInfo.outputPath("caught-up-settings.png") });

      await control.getByRole("button", { name: "Return to schedule", exact: true }).click();
      await expect(popup.locator("#schedule-state")).toHaveText("ON");
      await expect(options.getByRole("button", { name: "I'm caught up", exact: true })).toBeEnabled();
      await expect(page.locator("[data-despoilerze-hidden='true']")).toHaveCount(1);
      expect((await readSettings(harness.extensionPage)).catchUpMode.override).toBeUndefined();
    } finally {
      await harness.context.close();
    }
  });
}

test("caught-up weekend summary shows the upcoming session's end", async ({ browserName, playwright }, testInfo) => {
  test.skip(browserName !== "chromium", "Chrome extensions can only be loaded in Chromium.");
  const harness = await launchExtension(playwright);

  try {
    const nextSaturday = new Date();
    nextSaturday.setDate(nextSaturday.getDate() + ((6 - nextSaturday.getDay() + 7) % 7 || 7));
    nextSaturday.setHours(0, 0, 0, 0);
    const saved = await readSettings(harness.extensionPage);
    saved.catchUpMode.override = { state: "off", reason: "caught-up", untilUtc: nextSaturday.toISOString() };
    await writeSettings(harness.extensionPage, saved);

    for (const surface of ["popup", "options"]) {
      const page = await harness.context.newPage();
      await page.goto(extensionUrl(harness.extensionId, `src/${surface}/index.html`));
      await expect(page.locator("#next-protection")).toHaveText(/Saturday at 00:00$/);
      await expect(page.locator("#protection-ends")).toHaveText("Next Sunday at 23:59");
      await expect(page.locator("#session-status")).toContainText("This session has ended");
      await page.locator(".schedule-panel").screenshot({ path: testInfo.outputPath(`weekend-${surface}.png`) });
    }

    saved.catchUpMode.schedule = { mode: "always", days: [], startTime: "00:00", endTime: "23:59" };
    saved.catchUpMode.override = { state: "off", reason: "caught-up" };
    await writeSettings(harness.extensionPage, saved);
    for (const surface of ["popup", "options"]) {
      const page = await harness.context.newPage();
      await page.goto(extensionUrl(harness.extensionId, `src/${surface}/index.html`));
      await expect(page.locator("#next-protection")).toHaveText("Not scheduled");
      await expect(page.locator("#protection-ends")).toHaveText("Not scheduled");
    }
  } finally {
    await harness.context.close();
  }
});

test("auto-saves pack, custom term, and supported site filtering changes from options", async ({ browserName, playwright }) => {
  test.skip(browserName !== "chromium", "Chrome extensions can only be loaded in Chromium.");

  const harness = await launchExtension(playwright);

  try {
    const options = await harness.context.newPage();
    await options.goto(extensionUrl(harness.extensionId, "src/options/index.html"));

    await options.getByRole("button", { name: /Entertainment/ }).click();
    const realityTvCheckbox = options.locator("input[data-pack-id='reality-tv']");
    await expect(realityTvCheckbox).toBeVisible();
    await realityTvCheckbox.check();

    await options.locator("#custom-terms").fill("The Traitors\nLove Island final");
    await options.locator(".site-toggle-card", { hasText: "BBC" }).locator("input").uncheck();
    await expect(options.getByRole("button", { name: "Save settings" })).toHaveCount(0);
    await expect(options.locator("#autosave-status")).toHaveText("Saved.");

    const saved = await readSettings(harness.extensionPage);
    expect(saved.enabledPacks).toContain("f1");
    expect(saved.enabledPacks).toContain("reality-tv");
    expect(saved.customTerms).toEqual(["The Traitors", "Love Island final"]);
    expect(saved.trustedSites).toEqual(["www.bbc.co.uk", "www.bbc.com"]);
  } finally {
    await harness.context.close();
  }
});

for (const { id, label, castSpoiler, showSpoiler, safe } of [
  { id: "the-traitors", label: "The Traitors", castSpoiler: "Bella Ramsey was banished", showSpoiler: "The Celebrity Traitors winner revealed", safe: "James Acaster announces a comedy tour" },
  { id: "big-brother", label: "Big Brother", castSpoiler: "Philip Regan was evicted", showSpoiler: "Big Brother nominations revealed", safe: "Harry wins a charity raffle" }
]) {
  test(`${label} selection persists, protects page cards and can be turned off`, async ({ browserName, playwright }, testInfo) => {
    test.skip(browserName !== "chromium", "Chrome extensions can only be loaded in Chromium.");
    const harness = await launchExtension(playwright);

    try {
      await writeSettings(harness.extensionPage, {
        catchUpMode: { enabled: true, sensitivity: "balanced" },
        enabledPacks: [], customTerms: [], trustedSites: []
      });
      const options = await harness.context.newPage();
      await options.goto(extensionUrl(harness.extensionId, "src/options/index.html"));
      await options.getByRole("button", { name: /Entertainment/ }).click();
      const pack = options.locator(`input[data-pack-id='${id}']`);
      await pack.check();
      await expect(options.locator("#autosave-status")).toHaveText("Saved.");
      expect((await readSettings(harness.extensionPage)).enabledPacks).toEqual([id]);
      await options.reload();
      await expect(pack).toBeChecked();
      await expect(options.locator("input[data-pack-id='reality-tv']")).not.toBeChecked();
      await options.locator(".topic-card").filter({ has: pack }).screenshot({ path: testInfo.outputPath(`${id}-pack.png`) });

      const popup = await harness.context.newPage();
      await popup.goto(extensionUrl(harness.extensionId, "src/popup/index.html"));
      await expect(popup.locator("#enabled-packs-summary")).toHaveText(label);

      const page = await harness.context.newPage();
      // Synthetic examples, not actual contestant outcomes.
      await page.route("https://www.bbc.co.uk/culture", route => route.fulfill({
        contentType: "text/html",
        body: `<!doctype html><title>${label} protection fixture</title>
          <style>article { width: 520px; min-height: 120px; margin: 16px; }</style>
          <main>
            <article id="cast-spoiler"><h2>${castSpoiler}</h2></article>
            <article id="show-spoiler"><h2>${showSpoiler}</h2></article>
            <article id="safe"><h2>${safe}</h2></article>
            <article id="other-show"><h2>Love Island couple dumped after recoupling</h2></article>
          </main>`
      }));
      await page.goto("https://www.bbc.co.uk/culture");
      await expect(page.locator("[data-despoilerze-hidden='true']")).toHaveCount(2);
      await expect(page.locator("#cast-spoiler")).toHaveAttribute("data-despoilerze-hidden", "true");
      await expect(page.locator("#safe")).not.toHaveAttribute("data-despoilerze-hidden", "true");
      await expect(page.locator("#other-show")).not.toHaveAttribute("data-despoilerze-hidden", "true");
      await page.getByRole("button", { name: "Reveal once", exact: true }).first().click();
      await expect(page.locator("[data-despoilerze-hidden='true']")).toHaveCount(1);
      await pack.uncheck();
      await expect(options.locator("#autosave-status")).toHaveText("Saved.");
      await expect(page.locator("[data-despoilerze-hidden='true']")).toHaveCount(0);
    } finally {
      await harness.context.close();
    }
  });
}

test("pausing F1 leaves tennis protected and Resume restores F1 on the open page", async ({ playwright }, testInfo) => {
  const harness = await launchExtension(playwright);
  try {
    await writeSettings(harness.extensionPage, {
      catchUpMode: { enabled: true, sensitivity: "balanced" },
      enabledPacks: ["f1", "tennis"], customTerms: [], trustedSites: []
    });
    const page = await harness.context.newPage();
    await page.route("https://www.bbc.co.uk/news", route => route.fulfill({
      contentType: "text/html",
      body: '<style>article{width:400px;height:160px}</style><article id="race"><h2>Norris wins the Grand Prix</h2></article><article id="tennis"><h2>Alcaraz wins in straight sets</h2></article>'
    }));
    await page.goto("https://www.bbc.co.uk/news");
    const hidden = page.locator("[data-despoilerze-hidden='true']");
    await expect(hidden).toHaveCount(2);
    const options = await harness.context.newPage();
    await options.goto(extensionUrl(harness.extensionId, "src/options/index.html"));
    const pause = options.getByLabel("Pause Formula 1 until");
    await pause.fill("2099-01-15");
    await expect(hidden).toHaveCount(1);
    await expect(hidden).toHaveId("tennis");
    await options.reload();
    await expect(pause).toHaveValue("2099-01-15");
    await options.locator(".topic-card").filter({ has: pause }).screenshot({ path: testInfo.outputPath("pause.png") });
    const popup = await harness.context.newPage();
    await popup.goto(extensionUrl(harness.extensionId, "src/popup/index.html"));
    await expect(popup.locator("#paused-topics")).toContainText("Formula 1 until 15 Jan 2099");
    await expect(popup.locator("#enabled-packs-summary")).toHaveText("Tennis");
    await options.getByRole("button", { name: "Resume Formula 1" }).click();
    await expect(hidden).toHaveCount(2);
    await expect(popup.locator("#paused-topics")).toBeHidden();
  } finally {
    await harness.context.close();
  }
});

test("BBC News protects a live F1 promo and late updates without covering neighbouring cards", async ({ playwright }) => {
  const harness = await launchExtension(playwright);
  try {
    await writeSettings(harness.extensionPage, {
      catchUpMode: { enabled: true, sensitivity: "balanced" },
      enabledPacks: ["f1"],
      customTerms: [],
      trustedSites: []
    });
    const page = await harness.context.newPage();
    const fixture = await readFile("tests/fixtures/sites/bbc/news-live.html", "utf8");
    await page.route("https://www.bbc.co.uk/news", route => route.fulfill({ contentType: "text/html", body: fixture }));
    await page.goto("https://www.bbc.co.uk/news");
    const hidden = page.locator("[data-despoilerze-hidden='true']");
    await expect(hidden).toHaveCount(1);
    await expect(hidden).toHaveId("live");
    const neighbour = page.locator("#news");
    const position = await neighbour.boundingBox();
    await page.getByRole("button", { name: "Reveal once" }).click();
    await expect(hidden).toHaveCount(0);
    await page.locator("#second h2").evaluate(el => { el.textContent = "Piastri retakes the lead from Norris"; });
    await expect(hidden).toHaveCount(1);
    await expect(hidden).toHaveId("second");
    expect(await neighbour.boundingBox()).toEqual(position);
  } finally {
    await harness.context.close();
  }
});

test("content script hides, reveals, and responds to settings changes", async ({ browserName, playwright }) => {
  test.skip(browserName !== "chromium", "Chrome extensions can only be loaded in Chromium.");

  const harness = await launchExtension(playwright);

  try {
    await writeSettings(harness.extensionPage, {
      catchUpMode: {
        enabled: true,
        expiresAtUtc: new Date(Date.now() + 60_000).toISOString(),
        sensitivity: "balanced"
      },
      enabledPacks: ["world-cup-2026"],
      customTerms: [],
      trustedSites: []
    });

    const page = await harness.context.newPage();
    await page.route("https://www.bbc.co.uk/sport", route => {
      route.fulfill({
        contentType: "text/html",
        body: bbcFixtureHtml()
      });
    });

    await page.goto("https://www.bbc.co.uk/sport", { waitUntil: "domcontentloaded" });
    await expect(page.locator("[data-despoilerze-hidden='true']")).toHaveCount(1);
    await expect(page.getByText("Possible spoiler hidden")).toBeVisible();

    await page.getByRole("button", { name: "Reveal once" }).click();
    await expect(page.locator("[data-despoilerze-hidden='true']")).toHaveCount(0);

    await page.evaluate(() => {
      const fixture = document.createElement("article");
      fixture.id = "late-spoiler";
      fixture.className = "promo";
      fixture.style.width = "520px";
      fixture.style.minHeight = "96px";
      fixture.innerHTML = "<h2>World Cup: Brazil top Group C with win over Morocco</h2>";
      document.body.appendChild(fixture);
    });
    await sendSettingsChanged(harness.extensionPage, "https://www.bbc.co.uk/*");

    await expect(page.locator("#late-spoiler[data-despoilerze-hidden='true']")).toHaveCount(1);

    const popup = await harness.context.newPage();
    await popup.goto(extensionUrl(harness.extensionId, "src/popup/index.html"));
    await page.bringToFront();
    await expect(popup.locator("#status-text")).toHaveText("Filtering this page");
    await expect(popup.locator("#reveal-all")).toBeEnabled();
    await popup.evaluate(() => {
      document.getElementById("reveal-all")?.click();
    });

    await expect(page.locator("[data-despoilerze-hidden='true']")).toHaveCount(0);

    await writeSettings(harness.extensionPage, {
      catchUpMode: {
        enabled: false,
        sensitivity: "balanced"
      },
      enabledPacks: ["world-cup-2026"],
      customTerms: [],
      trustedSites: []
    });
    await sendSettingsChanged(harness.extensionPage, "https://www.bbc.co.uk/*");
    await expect(page.locator("[data-despoilerze-hidden='true']")).toHaveCount(0);
  } finally {
    await harness.context.close();
  }
});

test("content script runs on The Guardian and hides Guardian story cards", async ({ browserName, playwright }) => {
  test.skip(browserName !== "chromium", "Chrome extensions can only be loaded in Chromium.");

  const harness = await launchExtension(playwright);

  try {
    await writeSettings(harness.extensionPage, {
      catchUpMode: {
        enabled: true,
        expiresAtUtc: new Date(Date.now() + 60_000).toISOString(),
        sensitivity: "balanced"
      },
      enabledPacks: ["world-cup-2026"],
      customTerms: [],
      trustedSites: []
    });

    const page = await harness.context.newPage();
    await page.route("https://www.theguardian.com/football", route => {
      route.fulfill({
        contentType: "text/html",
        body: guardianFixtureHtml()
      });
    });

    await page.goto("https://www.theguardian.com/football", { waitUntil: "domcontentloaded" });

    await expect(page.locator("#guardian-spoiler[data-despoilerze-hidden='true']")).toHaveCount(1);
    await expect(page.locator("#guardian-safe[data-despoilerze-hidden='true']")).toHaveCount(0);
    await expect(page.getByText("Possible spoiler hidden")).toBeVisible();
  } finally {
    await harness.context.close();
  }
});

test("MSN stays optional when access is declined", async ({ playwright }) => {
  const harness = await launchExtension(playwright);
  try {
    const options = await harness.context.newPage();
    await options.goto(extensionUrl(harness.extensionId, "src/options/index.html"));
    const before = await readSettings(options);
    await expect(options.locator("#msn-status")).toContainText("Off in this browser");
    const toggle = options.locator(".site-toggle-card", { hasText: "MSN" }).locator("input");
    await expect(toggle).toBeDisabled();
    await options.evaluate(() => {
      // Native permission dialogs are outside Playwright's page. Simulate declining one.
      Object.assign(chrome.permissions, { request: async (requested: chrome.permissions.Permissions) => {
        document.body.dataset.requested = JSON.stringify(requested);
        return false;
      } });
    });
    await options.getByRole("button", { name: "Allow MSN" }).click();
    await expect(options.locator("#msn-status")).toContainText("Permission declined");
    expect(JSON.parse((await options.locator("body").getAttribute("data-requested"))!)).toEqual({
      origins: ["https://www.msn.com/*", "https://msn.com/*"], permissions: ["scripting"]
    });
    await expect(toggle).toBeDisabled();
    expect(await readSettings(options)).toEqual(before);
    expect((await options.evaluate(() => chrome.permissions.getAll())).origins?.some(host => host.includes("msn.com"))).toBe(false);
  } finally {
    await harness.context.close();
  }
});

test("MSN shadow-root feeds preserve layout, follow updates and respond to reveal and site settings", async ({ playwright }) => {
  const harness = await launchExtension(playwright, true);
  try {
    const saved: Settings = {
      catchUpMode: { enabled: false, sensitivity: "balanced" },
      enabledPacks: ["f1"], customTerms: [], trustedSites: []
    };
    await writeSettings(harness.extensionPage, saved);
    const page = await harness.context.newPage();
    const fixture = await readFile("tests/fixtures/sites/msn/feed.html", "utf8");
    await page.route("https://www.msn.com/en-gb", route => route.fulfill({ contentType: "text/html", body: fixture }));
    await page.goto("https://www.msn.com/en-gb");

    const geometry = () => page.locator("cs-responsive-card, cs-responsive-card img").evaluateAll(elements => elements.map(element => {
      const { x, y, width, height } = element.getBoundingClientRect();
      return { x, y, width, height };
    }));
    const before = await geometry();
    saved.catchUpMode.enabled = true;
    await writeSettings(harness.extensionPage, saved);
    await expect(page.locator("#spoiler-card")).toHaveAttribute("data-despoilerze-hidden", "true");
    await expect(page.locator("#spoiler-row")).toHaveAttribute("data-despoilerze-hidden", "true");
    await expect(page.locator("#spoiler-card")).toHaveCSS("filter", "blur(10px)");
    await expect(page.locator("#spoiler-row")).toHaveCSS("filter", "blur(10px)");
    await expect(page.locator("#safe-card[data-despoilerze-hidden], #unrelated-card[data-despoilerze-hidden], #safe-row[data-despoilerze-hidden], #nav-link[data-despoilerze-hidden], #digest[data-despoilerze-hidden]")).toHaveCount(0);
    expect(await geometry()).toEqual(before);

    await page.getByRole("button", { name: "Reveal once", exact: true }).first().click();
    await expect(page.locator("#spoiler-card")).toHaveAttribute("data-despoilerze-revealed", "true");
    await expect(page.locator("#spoiler-card")).toHaveCSS("filter", "none");
    await expect(page.locator("#spoiler-row")).toHaveAttribute("data-despoilerze-hidden", "true");
    await page.getByRole("button", { name: "Reveal all on page", exact: true }).click();
    await expect(page.locator("[data-despoilerze-hidden='true']")).toHaveCount(0);
    expect(await geometry()).toEqual(before);

    // Upgrade a component after it has been inserted into an already-observed root.
    await page.locator("cs-responsive-feed-layout").evaluate(element => {
      element.shadowRoot!.appendChild(document.createElement("msn-late-feed"));
    });
    await page.evaluate(() => {
      customElements.define("msn-late-feed", class extends HTMLElement {
        constructor() {
          super();
          const root = this.attachShadow({ mode: "open" });
          root.innerHTML = `<style>:host { display: block; } cs-responsive-card { display: block; height: 180px; }</style>
            <cs-responsive-card id="late-card" role="article" title="Hamilton wins the Formula 1 Grand Prix"></cs-responsive-card>`;
        }
      });
    });
    await expect(page.locator("#late-card")).toHaveAttribute("data-despoilerze-hidden", "true");
    await expect(page.locator("#spoiler-card")).toHaveCSS("filter", "none");
    await expect(page.locator("#spoiler-row")).toHaveCSS("filter", "none");

    // A safe-to-spoiler mutation entirely inside a shadow root must be observed.
    await page.locator("#safe-card a").evaluate(element => {
      element.textContent = "Norris wins the Formula 1 Grand Prix";
    });
    await expect(page.locator("#safe-card")).toHaveAttribute("data-despoilerze-hidden", "true");

    await page.locator("#safe-card").evaluate(element => {
      element.setAttribute("title", "Rail timetable changes announced for weekend services");
      const link = element.shadowRoot!.querySelector("a")!;
      link.textContent = "Rail timetable changes announced for weekend services";
      link.setAttribute("href", "/en-gb/news/rail/ar-replacement");
    });
    await expect(page.locator("#safe-card")).not.toHaveAttribute("data-despoilerze-hidden");

    await page.locator("msn-late-feed").evaluate(element => element.remove());
    await expect(page.locator("[data-despoilerze-detached-overlay]")).toHaveCount(0);
    await page.locator("cs-responsive-feed-layout").evaluate(element => {
      element.shadowRoot!.appendChild(document.createElement("msn-late-feed"));
    });
    await expect(page.locator("#late-card")).toHaveAttribute("data-despoilerze-hidden", "true");

    const options = await harness.context.newPage();
    await options.goto(extensionUrl(harness.extensionId, "src/options/index.html"));
    const msnToggle = options.locator(".site-toggle-card", { hasText: "MSN" }).locator("input");
    await msnToggle.uncheck();
    await expect.poll(async () => (await readSettings(harness.extensionPage)).trustedSites).toEqual(["www.msn.com", "msn.com"]);
    await expect(page.locator("[data-despoilerze-hidden='true']")).toHaveCount(0);
    await msnToggle.check();
    await expect(page.locator("#late-card")).toHaveAttribute("data-despoilerze-hidden", "true");
    await options.getByRole("button", { name: "I'm caught up", exact: true }).click();
    await expect(page.locator("[data-despoilerze-hidden='true']")).toHaveCount(0);
    await expect(page.locator("[data-despoilerze-detached-overlay]")).toHaveCount(0);
  } finally {
    await harness.context.close();
  }
});

test("bare MSN stops scanning on removal and stays off after a reload", async ({ playwright }) => {
  const harness = await launchExtension(playwright, true);
  try {
    await writeSettings(harness.extensionPage, {
      catchUpMode: { enabled: true, sensitivity: "balanced" },
      enabledPacks: ["f1"], customTerms: [], trustedSites: []
    });
    const page = await harness.context.newPage();
    const fixture = await readFile("tests/fixtures/sites/msn/feed.html", "utf8");
    await page.route("https://msn.com/en-us", route => route.fulfill({ contentType: "text/html", body: fixture }));
    await page.goto("https://msn.com/en-us");
    await expect(page.locator("#spoiler-card")).toHaveAttribute("data-despoilerze-hidden", "true");
    await expect(page.locator("#safe-card")).not.toHaveAttribute("data-despoilerze-hidden");
    const options = await harness.context.newPage();
    await options.goto(extensionUrl(harness.extensionId, "src/options/index.html"));
    await expect(options.locator("#msn-status")).toContainText("Allowed in this browser");
    await options.evaluate(() => chrome.permissions.remove({ origins: ["https://www.msn.com/*"] }));
    await expect(options.locator("#msn-status")).toContainText("Only msn.com is allowed");
    const scripts = await options.evaluate(() => chrome.scripting.getRegisteredContentScripts());
    expect(scripts.map(script => script.matches)).toEqual([["https://msn.com/*"]]);
    await expect(page.locator("#spoiler-card")).toHaveAttribute("data-despoilerze-hidden", "true");
    await options.getByRole("button", { name: "Remove MSN access" }).click();
    await expect(options.locator("#msn-status")).toContainText("Off in this browser");
    await expect(page.locator("[data-despoilerze-hidden='true']")).toHaveCount(0);
    const granted = await options.evaluate(() => chrome.permissions.getAll());
    expect(granted.origins).toHaveLength(7);
    expect(granted.permissions).not.toContain("scripting");
    await page.reload();
    await expect(page.locator("#spoiler-card")).toBeAttached();
    await expect(page.locator("[data-despoilerze-hidden='true']")).toHaveCount(0);
  } finally {
    await harness.context.close();
  }
});

test("content script hides YouTube F1 cards populated after initial render", async ({ browserName, playwright }) => {
  test.skip(browserName !== "chromium", "Chrome extensions can only be loaded in Chromium.");

  const harness = await launchExtension(playwright);

  try {
    await writeSettings(harness.extensionPage, {
      catchUpMode: {
        enabled: true,
        schedule: {
          mode: "always",
          days: [],
          startTime: "00:00",
          endTime: "23:59"
        },
        sensitivity: "lockdown"
      },
      enabledPacks: ["f1"],
      customTerms: [],
      trustedSites: []
    });

    const page = await harness.context.newPage();
    await page.route("https://www.youtube.com/", route => {
      route.fulfill({
        contentType: "text/html",
        body: youtubeHydrationFixtureHtml()
      });
    });

    await page.goto("https://www.youtube.com/", { waitUntil: "domcontentloaded" });

    await expect(page.locator("#qualifying-card[data-despoilerze-hidden='true']")).toHaveCount(1);
    await expect(page.locator("#sprint-card[data-despoilerze-hidden='true']")).toHaveCount(1);
  } finally {
    await harness.context.close();
  }
});

test("YouTube home grid keeps card and thumbnail geometry through hiding and both reveal actions", async ({ playwright }, testInfo) => {
  const harness = await launchExtension(playwright);

  try {
    const settings: Settings = {
      catchUpMode: { enabled: false, sensitivity: "lockdown" },
      enabledPacks: ["f1"],
      customTerms: [],
      trustedSites: []
    };
    await writeSettings(harness.extensionPage, settings);

    const page = await harness.context.newPage();
    await page.setViewportSize({ width: 1600, height: 1000 });
    const fixture = await readFile("tests/fixtures/sites/youtube/home-grid-layout.html", "utf8");
    await page.route("https://www.youtube.com/", route => route.fulfill({ contentType: "text/html", body: fixture }));
    await page.goto("https://www.youtube.com/", { waitUntil: "domcontentloaded" });
    await sendSettingsChanged(harness.extensionPage, "https://www.youtube.com/*");

    const originalGeometry = await youtubeCardGeometry(page);
    await page.screenshot({ path: testInfo.outputPath("youtube-original.png") });
    await writeSettings(harness.extensionPage, { ...settings, catchUpMode: { enabled: true, sensitivity: "lockdown" } });
    await sendSettingsChanged(harness.extensionPage, "https://www.youtube.com/*");
    await expect(page.locator("[data-despoilerze-hidden='true']")).toHaveCount(2);
    await page.screenshot({ path: testInfo.outputPath("youtube-hidden.png") });

    expect(await youtubeCardGeometry(page)).toEqual(originalGeometry);
    await expect(page.locator("#contents > ytd-rich-item-renderer")).toHaveCount(6);
    await expect(page.locator("#fp2-card")).toHaveCSS("filter", "blur(10px)");
    await expect(page.locator("#gaming-card")).toHaveCSS("filter", "none");

    await page.getByRole("button", { name: "Reveal once", exact: true }).first().click();
    await expect(page.locator("#fp2-card[data-despoilerze-hidden='true']")).toHaveCount(0);
    await expect(page.locator("#qualifying-card[data-despoilerze-hidden='true']")).toHaveCount(1);
    expect(await youtubeCardGeometry(page)).toEqual(originalGeometry);

    await page.getByRole("button", { name: "Reveal all on page", exact: true }).click();
    await expect(page.locator("[data-despoilerze-hidden='true'], .despoilerze-overlay")).toHaveCount(0);
    expect(await youtubeCardGeometry(page)).toEqual(originalGeometry);
    await expect(page.locator("#fp2-card")).toHaveCSS("filter", "none");
    await page.screenshot({ path: testInfo.outputPath("youtube-revealed.png") });

    // A subsequent scan must respect both explicit reveal choices.
    await sendSettingsChanged(harness.extensionPage, "https://www.youtube.com/*");
    await expect(page.locator("[data-despoilerze-hidden='true']")).toHaveCount(0);
  } finally {
    await harness.context.close();
  }
});

test("YouTube reveal controls follow resizing, scrolling and feed changes without leaving orphaned controls", async ({ playwright }) => {
  const harness = await launchExtension(playwright);

  try {
    await writeSettings(harness.extensionPage, {
      catchUpMode: { enabled: true, sensitivity: "lockdown" },
      enabledPacks: ["f1"],
      customTerms: [],
      trustedSites: []
    });
    const page = await harness.context.newPage();
    await page.setViewportSize({ width: 1600, height: 1000 });
    const fixture = await readFile("tests/fixtures/sites/youtube/home-grid-layout.html", "utf8");
    await page.route("https://www.youtube.com/", route => route.fulfill({ contentType: "text/html", body: fixture }));
    await page.goto("https://www.youtube.com/", { waitUntil: "domcontentloaded" });
    await expect(page.locator("[data-despoilerze-hidden='true']")).toHaveCount(2);
    await expectYouTubeOverlayAligned(page, "fp2-card");

    for (const width of [1100, 420, 1600]) {
      await page.setViewportSize({ width, height: 1000 });
      await expectYouTubeOverlayAligned(page, "fp2-card");
    }
    await page.evaluate(() => window.scrollTo(0, 260));
    await expectYouTubeOverlayAligned(page, "fp2-card");

    // Move the card without changing its size, as when content arrives above the feed.
    await page.evaluate(() => {
      const spacer = document.createElement("div");
      spacer.style.height = "120px";
      document.getElementById("feed-spacer")!.appendChild(spacer);
    });
    await expectYouTubeOverlayAligned(page, "fp2-card");

    // YouTube can scroll a feed within a container, independently of the document.
    await page.evaluate(() => {
      const main = document.querySelector("main")!;
      main.style.height = "500px";
      main.style.overflow = "auto";
      main.scrollTop = 180;
    });
    await expectYouTubeOverlayAligned(page, "fp2-card");
    await page.evaluate(() => document.querySelector("main")!.removeAttribute("style"));
    await expectYouTubeOverlayAligned(page, "fp2-card");

    // Retain the detached node to exercise a virtualised feed reusing a card.
    await page.evaluate(() => {
      const card = document.getElementById("fp2-card")!;
      const template = document.createElement("template");
      template.id = "removed-card";
      document.body.appendChild(template);
      template.content.appendChild(card);
    });
    await expect(page.locator(".despoilerze-overlay")).toHaveCount(1);
    await page.evaluate(() => {
      const template = document.querySelector<HTMLTemplateElement>("#removed-card")!;
      document.getElementById("contents")!.appendChild(template.content);
      template.remove();
    });
    await expect(page.locator("#fp2-card[data-despoilerze-hidden='true']")).toHaveCount(1);
    await expect(page.locator(".despoilerze-overlay")).toHaveCount(2);
    await expectYouTubeOverlayAligned(page, "fp2-card");

    await page.getByRole("button", { name: "Reveal all on page", exact: true }).first().click();
    await expect(page.locator("[data-despoilerze-hidden='true'], .despoilerze-overlay")).toHaveCount(0);
    await page.setViewportSize({ width: 1100, height: 1000 });
    await sendSettingsChanged(harness.extensionPage, "https://www.youtube.com/*");
    await expect(page.locator(".despoilerze-overlay")).toHaveCount(0);
  } finally {
    await harness.context.close();
  }
});

test("YouTube Shorts reassesses reused players and remembers reveals by video", async ({ playwright }) => {
  const harness = await launchExtension(playwright);

  try {
    const page = await openShortsFixture(harness);
    const player = page.locator("ytd-reel-video-renderer");
    await expect(player).toHaveCSS("filter", "blur(10px)");

    await changeShort(page, "safe", "A walk along the coast");
    await expect(player).toHaveCSS("filter", "none");
    await expect(page.locator(".despoilerze-overlay")).toHaveCount(0);
    await changeShort(page, "another-safe", "Making chocolate at home");
    await expect(player).toHaveCSS("filter", "none");

    await changeShort(page, "second-spoiler", shortsSpoilerTitle);
    await expect(player).toHaveCSS("filter", "blur(10px)");
    await expect(page.locator(".despoilerze-overlay")).toHaveCount(1);
    await page.getByRole("button", { name: "Reveal once", exact: true }).click();
    await expect(player).toHaveCSS("filter", "none");
    await page.locator("#likes").evaluate(element => element.textContent = "11 likes");
    await sendSettingsChanged(harness.extensionPage, "https://www.youtube.com/*");
    await expect(player).toHaveCSS("filter", "none");

    // A different video can have the same title. Only its ID distinguishes it.
    await page.evaluate(() => {
      history.pushState({}, "", "/shorts/third-spoiler");
      document.querySelector<HTMLAnchorElement>(".ytp-title-link")!.href = "/shorts/third-spoiler";
    });
    await expect(player).toHaveCSS("filter", "blur(10px)");
    await changeShort(page, "second-spoiler", shortsSpoilerTitle);
    await expect(player).toHaveCSS("filter", "none");

    // Updating the title of an explicitly revealed video must preserve that choice.
    await changeShort(page, "second-spoiler", "Hamilton wins dramatic Grand Prix");
    await expect(player).toHaveCSS("filter", "none");
    await changeShort(page, "third-spoiler", shortsSpoilerTitle);
    await expect(player).toHaveCSS("filter", "blur(10px)");
    expect(await page.evaluate(() => document.querySelector("ytd-reel-video-renderer")
      === (window as Window & { originalShort?: Element }).originalShort)).toBe(true);

    await page.getByRole("button", { name: "Reveal all on page", exact: true }).click();
    await changeShort(page, "fourth-spoiler", shortsSpoilerTitle);
    await expect(player).toHaveCSS("filter", "blur(10px)");
    await changeShort(page, "third-spoiler", shortsSpoilerTitle);
    await expect(player).toHaveCSS("filter", "none");
    // Remember the video even if YouTube replaces the renderer entirely.
    await player.evaluate(element => element.replaceWith(element.cloneNode(true)));
    await sendSettingsChanged(harness.extensionPage, "https://www.youtube.com/*");
    await expect(player).toHaveCSS("filter", "none");
  } finally {
    await harness.context.close();
  }
});

test("YouTube Shorts waits for matching metadata and handles adverts and rapid changes", async ({ playwright }) => {
  const harness = await launchExtension(playwright);

  try {
    const page = await openShortsFixture(harness);
    const player = page.locator("ytd-reel-video-renderer");
    await expect(player).toHaveCSS("filter", "blur(10px)");

    await page.evaluate(() => {
      history.pushState({}, "", "/shorts/delayed-safe");
      document.querySelector("h1")!.textContent = "A walk along the coast";
    });
    // The player link still describes the previous spoiler. A scan must keep it hidden.
    await sendSettingsChanged(harness.extensionPage, "https://www.youtube.com/*");
    await expect(player).toHaveCSS("filter", "blur(10px)");
    const settings = await readSettings(harness.extensionPage);
    for (const sensitivity of ["lockdown", "balanced"] as const) {
      settings.catchUpMode.sensitivity = sensitivity;
      await writeSettings(harness.extensionPage, settings);
      await sendSettingsChanged(harness.extensionPage, "https://www.youtube.com/*");
      await expect(player).toHaveCSS("filter", "blur(10px)");
    }
    await changeShort(page, "delayed-safe", "A walk along the coast");
    await expect(player).toHaveCSS("filter", "none");

    await changeShort(page, "delayed-spoiler", "");
    await changeShort(page, "delayed-spoiler", shortsSpoilerTitle);
    await expect(player).toHaveCSS("filter", "blur(10px)");
    const frames = await page.evaluate(async () => {
      history.pushState({}, "", "/shorts/another-spoiler");
      document.querySelector("h1")!.textContent = "Hamilton wins dramatic Grand Prix";
      const link = document.querySelector<HTMLAnchorElement>(".ytp-title-link")!;
      link.href = "/shorts/another-spoiler";
      link.textContent = "Hamilton wins dramatic Grand Prix";
      const filters: string[] = [];
      for (let frame = 0; frame < 6; frame += 1) {
        await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
        filters.push(getComputedStyle(document.querySelector("ytd-reel-video-renderer")!).filter);
      }
      return filters;
    });
    expect(frames).toEqual(Array(6).fill("blur(10px)"));
    await expect(page.locator(".despoilerze-overlay")).toHaveCount(1);

    // Adverts can omit the ordinary Shorts heading; the player link supplies the title.
    await page.locator("h1").evaluate(element => element.remove());
    await changeShort(page, "advert", "Sponsored chocolate advert");
    await expect(player).toHaveCSS("filter", "none");
    await expect(page.locator(".despoilerze-overlay")).toHaveCount(0);
    await changeShort(page, "advert-spoiler", shortsSpoilerTitle);
    await expect(player).toHaveCSS("filter", "blur(10px)");

    for (const [id, title] of [["fast-one", "Making chocolate"], ["fast-two", shortsSpoilerTitle], ["fast-three", "A walk along the coast"]]) {
      await changeShort(page, id, title);
    }
    await expect(player).toHaveCSS("filter", "none");
    await expect(page.locator(".despoilerze-overlay")).toHaveCount(0);
    // A malformed temporary link must not break subsequent observer callbacks.
    await page.locator(".ytp-title-link").evaluate(element => element.setAttribute("href", "https://["));
    await changeShort(page, "final-spoiler", shortsSpoilerTitle);
    await expect(player).toHaveCSS("filter", "blur(10px)");
  } finally {
    await harness.context.close();
  }
});

test("YouTube home cards discard stale protection after scrolling and reuse", async ({ playwright }) => {
  const harness = await launchExtension(playwright);
  try {
    const page = await openHomeFeedUpdatesFixture(harness);
    const card = page.locator("#reused-card");
    await card.scrollIntoViewIfNeeded();
    await expect(card).toHaveCSS("filter", "blur(10px)");
    await expect(page.locator("#safe-card")).toHaveCSS("filter", "none");

    for (const [index, title] of ["Why This Triple Jump Made Erika Saraceni Go Viral", "Mix – Electronic music"].entries()) {
      await card.locator("a").evaluate((link, { index, title }) => {
        link.setAttribute("href", `/watch?v=unrelated-${index}`);
        link.textContent = title;
      }, { index, title });
      await expect(card).toHaveCSS("filter", "none");
      await expect(page.locator(".despoilerze-overlay")).toHaveCount(0);

      await card.locator("a").evaluate(link => {
        link.setAttribute("href", "/watch?v=next-spoiler");
        link.textContent = "Hamilton wins dramatic Grand Prix";
      });
      await expect(card).toHaveCSS("filter", "blur(10px)");
    }

    await page.getByRole("button", { name: "Reveal once" }).click();
    await card.locator(".views").evaluate(element => { element.textContent = "1,001 views"; });
    await card.locator("a").evaluate(link => { link.setAttribute("href", "/watch?v=next-spoiler&t=30"); });
    // An unchanged-settings rescan must also preserve the deliberate reveal.
    await sendSettingsChanged(harness.extensionPage, "https://www.youtube.com/*");
    await expect(card).toHaveCSS("filter", "none");

    // Same title, different video: reveal state belongs to the previous video.
    await card.locator("a").evaluate(link => { link.setAttribute("href", "/watch?v=another-spoiler"); });
    await expect(card).toHaveCSS("filter", "blur(10px)");
    await page.getByRole("button", { name: "Reveal all on page" }).click();
    await expect(card).toHaveCSS("filter", "none");
    await card.locator("a").evaluate(link => { link.setAttribute("href", "/watch?v=final-spoiler"); });
    await expect(card).toHaveCSS("filter", "blur(10px)");

    // YouTube can update accessible metadata separately from visible text.
    await card.locator("a").evaluate(link => {
      link.setAttribute("aria-label", link.textContent!);
      link.textContent = "Mix – Electronic music";
    });
    await expect(card).toHaveCSS("filter", "blur(10px)");
    await card.locator("a").evaluate(link => { link.setAttribute("aria-label", "Mix – Electronic music"); });
    await expect(card).toHaveCSS("filter", "none");
    await expect(page.locator(".despoilerze-overlay")).toHaveCount(0);
  } finally {
    await harness.context.close();
  }
});

test("YouTube protection is reassessed when sensitivity, topics or site settings change", async ({ playwright }) => {
  const harness = await launchExtension(playwright);
  try {
    const page = await openHomeFeedUpdatesFixture(harness);
    const settings = await readSettings(harness.extensionPage);
    const spoiler = page.locator("#reused-card");
    const topic = page.locator("#topic-card");
    await expect(spoiler).toHaveCSS("filter", "blur(10px)");
    await expect(topic).toHaveCSS("filter", "none");

    for (const sensitivity of ["lockdown", "balanced", "gentle", "lockdown"] as const) {
      settings.catchUpMode.sensitivity = sensitivity;
      await writeSettings(harness.extensionPage, settings);
      await sendSettingsChanged(harness.extensionPage, "https://www.youtube.com/*");
      await expect(topic).toHaveCSS("filter", sensitivity === "lockdown" ? "blur(10px)" : "none");
      await expect(spoiler).toHaveCSS("filter", sensitivity === "gentle" ? "none" : "blur(10px)");
      await expect(page.locator("#safe-card")).toHaveCSS("filter", "none");
    }

    settings.enabledPacks = [];
    await writeSettings(harness.extensionPage, settings);
    await sendSettingsChanged(harness.extensionPage, "https://www.youtube.com/*");
    await expect(page.locator("[data-despoilerze-hidden]")).toHaveCount(0);
    settings.enabledPacks = ["f1"];
    await writeSettings(harness.extensionPage, settings);
    await sendSettingsChanged(harness.extensionPage, "https://www.youtube.com/*");
    await expect(spoiler).toHaveCSS("filter", "blur(10px)");

    settings.trustedSites = ["youtube.com"];
    await writeSettings(harness.extensionPage, settings);
    await sendSettingsChanged(harness.extensionPage, "https://www.youtube.com/*");
    await expect(page.locator("[data-despoilerze-hidden]")).toHaveCount(0);
    settings.trustedSites = [];
    await writeSettings(harness.extensionPage, settings);
    await sendSettingsChanged(harness.extensionPage, "https://www.youtube.com/*");
    await expect(spoiler).toHaveCSS("filter", "blur(10px)");

    settings.catchUpMode.enabled = false;
    await writeSettings(harness.extensionPage, settings);
    await sendSettingsChanged(harness.extensionPage, "https://www.youtube.com/*");
    await expect(page.locator("[data-despoilerze-hidden]")).toHaveCount(0);
    settings.catchUpMode.enabled = true;
    await writeSettings(harness.extensionPage, settings);
    await sendSettingsChanged(harness.extensionPage, "https://www.youtube.com/*");
    await expect(spoiler).toHaveCSS("filter", "blur(10px)");
  } finally {
    await harness.context.close();
  }
});

async function openHomeFeedUpdatesFixture(harness: ExtensionHarness): Promise<Page> {
  await writeSettings(harness.extensionPage, {
    catchUpMode: { enabled: true, sensitivity: "balanced" },
    enabledPacks: ["f1"], customTerms: [], trustedSites: []
  });
  const page = await harness.context.newPage();
  await page.setViewportSize({ width: 1440, height: 1000 });
  const fixture = await readFile("tests/fixtures/sites/youtube/home-feed-updates.html", "utf8");
  await page.route("https://www.youtube.com/", route => route.fulfill({ contentType: "text/html", body: fixture }));
  await page.goto("https://www.youtube.com/", { waitUntil: "domcontentloaded" });
  return page;
}

const shortsSpoilerTitle = "Norris wins chaotic Monaco GP after late safety car";

async function openShortsFixture(harness: ExtensionHarness): Promise<Page> {
  await writeSettings(harness.extensionPage, {
    catchUpMode: { enabled: true, sensitivity: "balanced" },
    enabledPacks: ["f1"], customTerms: [], trustedSites: []
  });
  const page = await harness.context.newPage();
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.route("https://www.youtube.com/shorts/**", route => route.fulfill({
    contentType: "text/html",
    body: `<!doctype html><title>Shorts player reuse fixture</title>
      <style>ytd-reel-video-renderer { display: block; width: 600px; height: 700px; margin: 40px; }</style>
      <ytd-reel-video-renderer id="reel-video-renderer">
        <h1>${shortsSpoilerTitle}</h1>
        <a class="ytp-title-link" href="/shorts/first-spoiler">${shortsSpoilerTitle}</a>
        <span id="likes">10 likes</span>
      </ytd-reel-video-renderer>`
  }));
  await page.goto("https://www.youtube.com/shorts/first-spoiler");
  await page.evaluate(() => {
    (window as Window & { originalShort?: Element }).originalShort = document.querySelector("ytd-reel-video-renderer")!;
  });
  return page;
}

async function changeShort(page: Page, id: string, title: string): Promise<void> {
  await page.evaluate(({ id, title }) => {
    history.pushState({}, "", `/shorts/${id}`);
    const heading = document.querySelector("h1");
    if (heading) heading.textContent = title;
    const link = document.querySelector<HTMLAnchorElement>(".ytp-title-link")!;
    link.href = `/shorts/${id}`;
    link.textContent = title;
  }, { id, title });
}

async function expectYouTubeOverlayAligned(page: Page, cardId: string): Promise<void> {
  await expect.poll(() => page.evaluate(id => {
    const card = document.getElementById(id)!;
    const targetId = card.getAttribute("data-despoilerze-target-id");
    const overlay = document.querySelector(`.despoilerze-overlay[data-despoilerze-target-id='${targetId}']`);
    if (!overlay) return false;
    const cardRect = card.getBoundingClientRect();
    const overlayRect = overlay.getBoundingClientRect();
    return Math.abs(overlayRect.left - cardRect.left - 8) < 1
      && Math.abs(overlayRect.top - cardRect.top - 8) < 1
      && overlayRect.right <= cardRect.right
      && overlayRect.bottom <= cardRect.bottom
      && Array.from(overlay.querySelectorAll("button")).every(button => button.getBoundingClientRect().right <= cardRect.right);
  }, cardId)).toBe(true);
}

async function youtubeCardGeometry(page: Page) {
  return page.locator("ytd-rich-item-renderer, .thumbnail").evaluateAll(elements => elements.map(element => {
    const { x, y, width, height } = element.getBoundingClientRect();
    return { x, y, width, height };
  }));
}

async function launchExtension(playwright: PlaywrightApi, allowMsn = false): Promise<ExtensionHarness> {
  const userDataDir = await mkdtemp(join(tmpdir(), "despoilerize-e2e-"));
  const path = allowMsn ? await mkdtemp(join(tmpdir(), "despoilerize-msn-")) : extensionPath;
  const launch = () => playwright.chromium.launchPersistentContext(userDataDir, {
    channel: "chromium",
    headless: true,
    args: [
      `--disable-extensions-except=${path}`,
      `--load-extension=${path}`
    ]
  });

  if (allowMsn) {
    // Seed only the host grants in a disposable profile, then restore the real manifest
    // before clicking Allow MSN. Headless Chromium cannot accept native host prompts.
    await cp(extensionPath, path, { recursive: true });
    const file = join(path, "manifest.json");
    const original = await readFile(file, "utf8");
    const seed = JSON.parse(original);
    seed.host_permissions.push(...seed.optional_host_permissions);
    delete seed.optional_host_permissions;
    await writeFile(file, JSON.stringify(seed));
    const temporary = await launch();
    try {
      await getExtensionId(temporary);
    } finally {
      await temporary.close();
      await writeFile(file, original);
    }
  }
  const context = await launch();
  const extensionId = await getExtensionId(context);
  const extensionPage = await context.newPage();
  await extensionPage.goto(extensionUrl(extensionId, "assets/storage.js"));
  await expect.poll(async () => (await readSettings(extensionPage))?.catchUpMode.schedule?.mode).toBe("weekend");
  if (allowMsn) {
    const options = await context.newPage();
    await options.goto(extensionUrl(extensionId, "src/options/index.html"));
    await options.getByRole("button", { name: "Allow MSN" }).click();
    await expect(options.locator("#msn-status")).toContainText("Allowed in this browser");
    await options.close();
  }

  return {
    context,
    extensionId,
    extensionPage
  };
}

async function getExtensionId(context: BrowserContext): Promise<string> {
  let [serviceWorker] = context.serviceWorkers();

  if (!serviceWorker) {
    serviceWorker = await context.waitForEvent("serviceworker");
  }

  const extensionUrl = serviceWorker.url();
  const [, extensionId] = extensionUrl.match(/^chrome-extension:\/\/([^/]+)/) ?? [];

  if (!extensionId) {
    throw new Error(`Could not determine extension ID from ${extensionUrl}`);
  }

  return extensionId;
}

function extensionUrl(extensionId: string, path: string): string {
  return `chrome-extension://${extensionId}/${path}`;
}

async function readSettings(extensionPage: ExtensionHarness["extensionPage"]): Promise<Settings> {
  return extensionPage.evaluate(async key => {
    const result = await chrome.storage.sync.get(key);
    return result[key] as Settings;
  }, settingsKey);
}

async function writeSettings(extensionPage: ExtensionHarness["extensionPage"], settings: Settings): Promise<void> {
  await extensionPage.evaluate(
    async ({ key, value }) => chrome.storage.sync.set({ [key]: value }),
    { key: settingsKey, value: settings }
  );
  await expect.poll(async () => readSettings(extensionPage)).toEqual(settings);
}

async function sendSettingsChanged(extensionPage: ExtensionHarness["extensionPage"], url: string): Promise<void> {
  await extensionPage.evaluate(async targetUrl => {
    const [tab] = await chrome.tabs.query({ url: targetUrl });
    if (!tab?.id) throw new Error(`Could not find tab for ${targetUrl}`);
    await chrome.tabs.sendMessage(tab.id, { type: "DESPOILERZE_SETTINGS_CHANGED" });
  }, url);
}

test("the toolbar popup checks the active page on open and follows the end of a session", async ({ playwright }) => {
  const { context, extensionPage } = await launchExtension(playwright);
  try {
    await writeSettings(extensionPage, {
      catchUpMode: {
        enabled: true, sensitivity: "balanced",
        schedule: { mode: "always", days: [], startTime: "00:00", endTime: "23:59" }
      },
      enabledPacks: ["world-cup-2026"], customTerms: [], trustedSites: []
    });
    const page = await context.newPage();
    await page.route("https://www.bbc.co.uk/sport", route => route.fulfill({
      contentType: "text/html", body: bbcFixtureHtml()
    }));
    await page.goto("https://www.bbc.co.uk/sport");
    const hidden = page.locator("[data-despoilerze-hidden='true']");
    await expect(hidden).toHaveCount(1);
    await page.bringToFront();
    await extensionPage.evaluate(() => chrome.action.openPopup());
    const status = () => extensionPage.evaluate(() => {
      const popup = chrome.extension.getViews({ type: "popup" })[0]?.document;
      return {
        label: popup?.getElementById("status-text")?.textContent,
        revealDisabled: popup?.querySelector<HTMLButtonElement>("#reveal-all")?.disabled
      };
    });
    await expect.poll(status).toEqual({ label: "Filtering this page", revealDisabled: false });
    await extensionPage.evaluate(() => {
      chrome.extension.getViews({ type: "popup" })[0].document.getElementById("caught-up")!.click();
    });
    await expect.poll(status).toEqual({ label: "Protection is off", revealDisabled: true });
    await expect(hidden).toHaveCount(0);
  } finally {
    await context.close();
  }
});

test("popup and toolbar follow the current document, site access and selected topics", async ({ playwright }, testInfo) => {
  const { context, extensionId, extensionPage } = await launchExtension(playwright);
  try {
    const settings: Settings = {
      catchUpMode: { enabled: true, sensitivity: "balanced" },
      enabledPacks: ["f1"], customTerms: [], trustedSites: []
    };
    await writeSettings(extensionPage, settings);
    const popup = await context.newPage();
    await popup.goto(extensionUrl(extensionId, "src/popup/index.html"));
    const page = await context.newPage();
    const bbc = "https://www.bbc.co.uk/news";
    const other = "https://example.org/";
    for (const url of [bbc, other]) {
      await page.route(url, route => route.fulfill({ contentType: "text/html", body: "<h2>Local weather</h2>" }));
    }
    const checkStatus = async (label: string) => {
      await expect(popup.locator("#status-text")).toHaveText(label);
      await expect(popup.locator("#reveal-all")).toBeEnabled({ enabled: label === "Filtering this page" });
      await expect.poll(() => extensionPage.evaluate(async () => {
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        return chrome.action.getTitle({ tabId: tab.id });
      })).toBe("DeSpoilerize · " + label);
    };

    await page.goto(bbc);
    await checkStatus("Filtering this page");
    await expect(page.locator("[data-despoilerze-hidden='true']")).toHaveCount(0);
    await popup.locator("main").screenshot({ path: testInfo.outputPath("filtering.png") });
    await page.goto(other);
    await checkStatus("Can’t confirm filtering");
    await expect(popup.locator("#schedule-state")).toHaveText("ON");
    await expect(popup.locator("#toggle")).toBeEnabled();
    await expect(popup.locator("#open-options")).toBeEnabled();
    await popup.locator("main").screenshot({ path: testInfo.outputPath("unconfirmed.png") });
    await page.goBack();
    await checkStatus("Filtering this page");
    await page.reload();
    await checkStatus("Filtering this page");
    const otherTab = await context.newPage();
    await otherTab.goto("chrome://version/");
    await checkStatus("Can’t confirm filtering");
    await page.bringToFront();
    await checkStatus("Filtering this page");

    await writeSettings(extensionPage, { ...settings, trustedSites: ["www.bbc.co.uk"] });
    await checkStatus("Filtering is off for this site");
    await expect(popup.locator("#open-options")).toHaveText(/Manage sites/);
    await writeSettings(extensionPage, { ...settings, enabledPacks: [] });
    await checkStatus("No topics selected");
    await expect(popup.locator("#enabled-packs-summary")).toHaveText("None selected");
    const paused = { ...settings, pausedUntil: { f1: "2099-01-15" } };
    await writeSettings(extensionPage, paused);
    await checkStatus("All topics paused");
    await writeSettings(extensionPage, { ...paused, customTerms: ["My local team"] });
    await checkStatus("Filtering this page");
    await writeSettings(extensionPage, { ...settings, catchUpMode: { ...settings.catchUpMode, enabled: false } });
    await checkStatus("Protection is off");
    await writeSettings(extensionPage, settings);
    await checkStatus("Filtering this page");
  } finally {
    await context.close();
  }
});

function bbcFixtureHtml(): string {
  return `<!doctype html>
    <html>
      <head>
        <title>BBC Sport fixture</title>
        <style>
          article { display: block; width: 520px; min-height: 96px; margin: 16px; }
        </style>
      </head>
      <body>
        <main>
          <article class="promo" id="spoiler-card">
            <h2>England through after dramatic stoppage-time winner</h2>
            <p>Reaction and analysis from the World Cup group stage.</p>
          </article>
          <article class="promo" id="safe-card">
            <h2>England World Cup fixture preview and team news</h2>
            <p>Everything to know before kick-off.</p>
          </article>
        </main>
      </body>
    </html>`;
}

function guardianFixtureHtml(): string {
  return `<!doctype html>
    <html>
      <head>
        <title>Guardian fixture</title>
        <style>
          [data-component='card'], li { display: block; width: 520px; min-height: 96px; margin: 16px; }
        </style>
      </head>
      <body>
        <main id="maincontent">
          <section data-component="front-container">
            <div data-component="card" data-link-name="article" id="guardian-spoiler">
              <a data-link-name="article" href="/football/2026/jun/16/england-through-after-dramatic-stoppage-time-winner">
                <h3>England through after dramatic stoppage-time winner</h3>
                <p>Reaction and analysis from the World Cup group stage.</p>
              </a>
            </div>
            <div data-component="card" data-link-name="article" id="guardian-safe">
              <a data-link-name="article" href="/football/2026/jun/16/world-cup-preview">
                <h3>World Cup fixture preview and team news</h3>
              </a>
            </div>
          </section>
        </main>
      </body>
    </html>`;
}

function youtubeHydrationFixtureHtml(): string {
  return `<!doctype html>
    <html>
      <head>
        <title>YouTube hydration fixture</title>
        <style>
          ytd-rich-item-renderer, yt-lockup-view-model, a {
            display: block;
            width: 520px;
            min-height: 48px;
            margin: 16px;
          }
        </style>
      </head>
      <body>
        <main>
          <ytd-rich-item-renderer id="qualifying-card">
            <yt-lockup-view-model>
              <h3><a class="yt-lockup-metadata-view-model__title"><span id="qualifying-title">Loading video...</span></a></h3>
            </yt-lockup-view-model>
          </ytd-rich-item-renderer>
          <ytd-rich-item-renderer id="sprint-card">
            <yt-lockup-view-model>
              <h3><a class="yt-lockup-metadata-view-model__title"><span id="sprint-title">Loading video...</span></a></h3>
            </yt-lockup-view-model>
          </ytd-rich-item-renderer>
        </main>
        <script>
          window.setTimeout(() => {
            document.getElementById("qualifying-title").textContent = "Qualifying Highlights | 2026 Dutch Grand Prix";
            document.getElementById("sprint-title").textContent = "Sprint Highlights | 2026 Dutch Grand Prix";
          }, 1_000);
        </script>
      </body>
    </html>`;
}
