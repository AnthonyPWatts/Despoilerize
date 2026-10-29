# DeSpoilerize v1.2.0 — test build

## Availability

**Unpublished test build, prepared on 29 October 2026.** This version has not been submitted to the Chrome Web Store or Microsoft Edge Add-ons, and no Git tag or GitHub release has been created. Existing store installations do not automatically receive this build.

- [Download the Chrome/Edge test package](./despoilerize-v1.2.0-chrome-web-store.zip)
- [SHA-256 checksum](./SHA256SUMS.txt)

The archive uses the existing packaging script's `chrome-web-store` filename. It contains the same Manifest V3 extension for local testing in Chrome or Microsoft Edge; the filename does not indicate store publication. No Node.js installation or build tools are needed to use the ZIP.

## Changes

- Added MSN story-card and digest-row protection on `https://www.msn.com/*` and `https://msn.com/*`, including regional paths such as `/en-gb` and `/en-us`.
- Scanned headlines inside MSN's nested open shadow roots and blurred complete cards, including thumbnails, while preserving grid placement.
- Followed feed updates, lazy component upgrades and reused story cards. Removed observers and warning controls when their cards leave the feed.
- Added an MSN filtering toggle alongside the existing supported-site controls. Reveal once, Reveal all on page, sensitivity changes and session completion work across open shadow roots.
- Handled content-script environments without an accessible custom-element registry, using periodic root discovery while the page is visible and protection is active.

The version moved from 1.1.0 to 1.2.0 because MSN is an additional supported site. Existing settings and behaviour remain compatible. The only new host permissions are the two MSN addresses above; there are no new dependencies or data collection.

## Install in Microsoft Edge

Microsoft Edge uses Chromium and supports Chrome Web Store extensions. Its separate Add-ons store does not require a separate build for this extension. See [Microsoft's store-installation guidance](https://support.microsoft.com/en-us/edge/add-turn-off-or-remove-extensions-in-microsoft-edge) and [local-testing instructions](https://learn.microsoft.com/en-us/microsoft-edge/extensions/getting-started/extension-sideloading).

1. In the existing store-installed DeSpoilerize copy, open settings and export the settings file if you want to keep the same topics and schedule in the test copy.
2. Open `edge://extensions` and disable the existing DeSpoilerize copy. Keep it installed so its settings remain available when testing ends.
3. Extract the downloaded ZIP into a permanent folder. Select a folder where `manifest.json` is directly inside it, rather than selecting the ZIP itself.
4. On `edge://extensions`, enable **Developer mode**, choose **Load unpacked**, and select that extracted folder.
5. Open the test extension's popup and confirm it says **DeSpoilerize v1.2.0**. The unpacked copy has its own settings; import the exported file if required.
6. For the initial test, choose **Always on**, enable the required topics, choose Balanced or Lockdown, and confirm MSN filtering is enabled. Settings save automatically.
7. Refresh any existing MSN tabs, or open [MSN UK](https://www.msn.com/en-gb).

Chrome follows the same steps using `chrome://extensions`. Unpacked test copies require manual updates: replace the files in the same extracted folder, reload the extension from the extensions page, and refresh the MSN tabs.

To return to the store version, disable the test copy and re-enable the existing store copy. Only one copy should filter pages at a time.

## MSN smoke test

1. Browse home, sport and entertainment feeds. In Balanced mode, check clear result/spoiler headlines against previews and unrelated news. Lockdown also hides topic-only matches.
2. Scroll to load more cards and let the lead-story carousel advance. Confirm matching headlines and thumbnails blur together, neighbouring cards keep their places, and removed cards leave no warning controls behind.
3. Use **Reveal once**, then **Reveal all on page**. Confirm deliberate reveals survive ordinary feed updates and other matching stories remain protected as expected.
4. Change sensitivity, toggle MSN filtering, and end an active session using **I'm caught up**. Existing cards should respond without a page refresh.

For a missed spoiler or false positive, report the page URL, headline, selected topics, sensitivity and protection state. A screenshot can help show the card layout; remove personal details before sharing it.

MSN web pages are covered. Browser-managed pages such as `edge://newtab` are outside these host permissions. Closed shadow roots and text burnt into images cannot be read, and no mode guarantees that every spoiler is concealed.

## Verification

The following checks passed on 29 October 2026 for the v1.2.0 preparation:

- `npm test`: 664 tests passed, including MSN fixtures and the missing-registry regression.
- `npm run typecheck` and `npm run build`: passed.
- `npx playwright test`: 20 Chromium extension tests passed on the first v1.2.0 run, including MSN host injection, nested shadow roots, dynamic updates, settings, reveal controls and unchanged fixture geometry. The existing Traitors persistence test reported a saved state before the expected pack selection was observed in storage; it passed on an isolated rerun with `npx playwright test --grep "The Traitors selection persists"`. The cause of that intermittent failure has not been established. All 21 tests had also passed during MSN implementation before the version bump.
- `npm run package:chrome`: produced the 131,241-byte ZIP. Its root manifest reports 1.2.0, all 44 archived files match the tested build byte for byte, and the manifest, package metadata and lockfile versions agree. The checksum is recorded in `SHA256SUMS.txt`.
- The ZIP was extracted and loaded in a fresh Microsoft Edge 156.0.4314.50 profile. The popup reported v1.2.0; MSN fixture cards and digest rows were protected, Reveal once restored a card, and disabling MSN filtering cleared protection. No extension errors were recorded, and the captured protected page was visually inspected.
- A live MSN check in a fresh Chromium profile hid and revealed a real story using a custom protected term. Card width and height stayed unchanged, position stayed within one pixel, and no extension errors were recorded. The protected-page screenshot was visually inspected.

The automated fixtures do not represent every personalised MSN feed. The live check covers the card/reveal integration, rather than the accuracy of every topic pack. Edge verification used the synthetic MSN fixture; its personalised live feed remains a manual test. Store-managed upgrades and the Edge built-in new-tab feed have not been verified for this build.
