# DeSpoilerize v0.5

**Historical archive.** The [v1.1.0 store release](../v1.1/README.md) superseded v0.5.4 and included the v0.5.5 YouTube fixes. [Issue #5](https://github.com/AnthonyPWatts/Despoilerize/issues/5) still needs verification during ordinary browsing. The records below describe each build at the time.

Chrome Web Store release assets for DeSpoilerize v0.5.x.

## v0.5.5 bug fix

The unpublished v0.5.5 preparation below is retained for reference. Its changes are included in [v1.0.0](../v1.0/README.md), which supersedes this package for submission.

- Fixed stale spoiler blur when YouTube home-feed cards are reused for unrelated videos or their text and accessibility metadata change.
- Kept deliberate reveals for the same video during metadata updates, while assessing a different video independently even if its title is identical.
- Reassessed existing automatic hides when sensitivity, protected topics, site filtering or protection settings change, without requiring a page refresh.
- Preserved the previous Shorts fix while video metadata is incomplete.
- Added regression coverage for the reported athletics and music titles, card reuse, accessible-label updates and settings changes.

### Preparation status — 26 September 2026

**Prepared for release; not submitted or published.** v0.5.4 remains the published Chrome Web Store and latest GitHub release. No v0.5.5 Git tag or GitHub release has been created.

The fix is on `main` in commit `9c6c894`. [Issue #5](https://github.com/AnthonyPWatts/Despoilerize/issues/5) remains open pending release and verification during normal YouTube browsing. A page refresh cleared the original reported false positives, but the exact live DOM update sequence was not captured. Automated checks use synthetic fixtures; see the [home-feed and sensitivity smoke test](../../README.md#youtube-home-feed-updates-and-sensitivity-regression).

There are no changes to permissions, dependencies, data collection, topic vocabulary or sensitivity thresholds. Existing store screenshots and promotional assets remain applicable.

Release preparation verification completed against v0.5.5 using the locked dependencies:

- `npm test`: all 88 unit tests passed.
- `npm run typecheck`: passed.
- `npm run package:chrome`: built and packaged successfully.
- `npx playwright test`: all 12 Chromium extension tests passed against the packaged build, including the existing grid and Shorts regressions.
- The ZIP has a root v0.5.5 manifest, all referenced extension assets are present, and all 44 archived files match the tested build byte for byte.
- Package size: 120,325 bytes. SHA-256: `e9142e14f818dffacf4e15d1ba9800462790081d6be210a0fcdebe31979155b0`.

When release is authorised, upload the verified [v0.5.5 ZIP](./despoilerize-v0.5.5-chrome-web-store.zip) to the existing Chrome Web Store item and record its actual review status. Confirm store publication before publishing the corresponding GitHub release, then update the current-release documentation. Preparation alone does not indicate store submission or approval.

## v0.5.4 bug fix

- Fixed spoiler blur carrying over to unrelated YouTube Shorts when scrolling between videos.
- Kept later spoilers protected after using **Reveal once** or **Reveal all on page**, while remembering deliberate reveals when revisiting the same video during that page session.
- Kept existing protection in place while YouTube updates the next video's metadata, and removed stale warning controls once a safe video is ready.
- Added browser regressions for reused players, delayed metadata, identical titles with different video IDs, adverts, rapid changes and reveal behaviour.

### Publication status — 26 September 2026

v0.5.4 is **published in the [Chrome Web Store](https://chromewebstore.google.com/detail/despoilerize/ekckhdeeoilbnocmcpnhbcocbapjpmof)**. The live listing was checked on 26 September 2026 and reports version 0.5.4, with an updated date of 21 September 2026.

It was submitted for review on 21 September 2026 with automatic publication enabled after approval. v0.5.3 was the published version at submission.

The fix and release package are on `main` in commits `7125e6e` and `ee6d6fc`. The [v0.5.4 GitHub release](https://github.com/AnthonyPWatts/Despoilerize/releases/tag/v0.5.4) was published on 26 September 2026 and is marked as the latest release. Its tag points to release commit `ee6d6fc`. The uploaded asset's SHA-256 and size were checked against the archived package on the same date and matched.

There are no new permissions, dependencies or data collection. Existing screenshots and promotional assets remain applicable to this bug-fix release.

The source change was verified on live YouTube in an isolated Brave profile: scrolling to an unrelated Short cleared its blur, a subsequent protected video remained hidden, and revisiting an explicitly revealed video preserved that choice. Live advert transitions were not observed; adverts and rapid metadata changes are covered by synthetic browser fixtures. See [the Shorts smoke test](../../README.md#youtube-shorts-regression).

Release verification completed using the locked dependencies, including Vite 8.0.16:

- `vitest run`: 80 tests passed.
- `tsc --noEmit`: passed.
- `playwright test`: all ten Chromium extension tests passed against the v0.5.4 build.
- `npm run package:chrome`: built and packaged successfully. The archive has a root v0.5.4 manifest, all referenced extension assets are present, and all 44 archived files match the tested build byte for byte.
- Package size: 120,052 bytes. SHA-256: `9cfc0669bf6b359fb7394cf1182782b439ea11f2f08438afff49c0b921c0f447`.

## v0.5.3 bug fix

- Fixed hidden YouTube home cards expanding to the full feed width. Cards and thumbnails now retain their original sizes and grid positions when hidden or revealed.
- Kept reveal controls aligned with their cards during resizing, scrolling and feed changes, and removed controls when their cards leave the page.
- Added Chromium regressions for layout preservation, both reveal actions, responsive layouts and card removal/reinsertion.

See [issue #4](https://github.com/AnthonyPWatts/Despoilerize/issues/4) for the investigation and [the YouTube smoke test](../../README.md#youtube-home-grid-regression) for live browser checks. The blur strength is unchanged; this fix corrects the unintended enlargement.

### Publication status — 26 September 2026

v0.5.3 was submitted to the [Chrome Web Store](https://chromewebstore.google.com/detail/despoilerize/ekckhdeeoilbnocmcpnhbcocbapjpmof) on 12 September 2026 with automatic publication enabled after approval. The dashboard confirmed it as published on 21 September 2026. It has since been superseded by v0.5.4.

The fix and release package are on `main` in commits `13d2fb4` and `ae9bf79`. Issue #4 is closed. The [v0.5.3 GitHub release](https://github.com/AnthonyPWatts/Despoilerize/releases/tag/v0.5.3) was published on 26 September 2026 as a historical release. Its tag points to release commit `ae9bf79`. The uploaded asset's SHA-256 and size were checked against the archived package on the same date and matched.

Release verification completed:

- `npm test`: 80 tests passed.
- `npm run typecheck`: passed.
- `npx playwright test`: all eight Chromium extension tests passed against the v0.5.3 build.
- `npm run package:chrome`: built and packaged successfully; the root manifest reports v0.5.3 and all 44 archived files match the tested build.
- The GitHub release asset's SHA-256 matches the local ZIP: `527a4546e44afd77e316f14e582681491ba88a1edf8b25d2b6c9bd5af8caa47f`.

Browser regression tests use synthetic fixtures. Live YouTube behaviour and thumbnail readability still require the documented manual smoke test.

## Highlights

- Added schedule-led protection controls for weekend, daily, custom, always-on, and paused protection.
- Added popup overrides that temporarily protect now or pause protection without replacing the saved schedule.
- Added supported-site filtering controls for Google, Google News, BBC, The Guardian, and YouTube.
- Added enabled, paused, and disabled extension action icons so the toolbar reflects the current protection state.
- Refreshed the Chrome Web Store screenshots from the running extension rather than staged copies of its UI.
- Removed the manual settings save button because settings changes are saved automatically.
- Fixed YouTube cards that populate their titles after the initial page render so F1 spoilers are still hidden.

## Package

- [despoilerize-v0.5.5-chrome-web-store.zip](./despoilerize-v0.5.5-chrome-web-store.zip) — prepared, not published
- [despoilerize-v0.5.4-chrome-web-store.zip](./despoilerize-v0.5.4-chrome-web-store.zip)
- [despoilerize-v0.5.3-chrome-web-store.zip](./despoilerize-v0.5.3-chrome-web-store.zip)
- [despoilerize-v0.5.2-chrome-web-store.zip](./despoilerize-v0.5.2-chrome-web-store.zip)
- [despoilerize-v0.5.1-chrome-web-store.zip](./despoilerize-v0.5.1-chrome-web-store.zip)
- [despoilerize-v0.5.0-chrome-web-store.zip](./despoilerize-v0.5.0-chrome-web-store.zip)

## Screenshots

- [Protection popup](./screenshots/01-protection-popup.png)
- [Settings schedule and topics](./screenshots/02-settings-schedule-topics.png)
- [Supported sites settings](./screenshots/03-supported-sites-settings.png)
- [Spoiler hidden on page](./screenshots/04-spoiler-hidden-on-page.png)
- [Reveal controls](./screenshots/05-reveal-controls.png)

Run `npm run screenshots:store` to rebuild the extension and reproduce all five images in Playwright Chromium. The popup and settings images use the built extension pages. The on-page images serve the clearly labelled [`capture-page.html`](../../tests/fixtures/store/capture-page.html) fixture through a locally intercepted supported URL, allowing the real content script to inject its blur, spoiler reason, and reveal controls without presenting the fixture as a live third-party page. The capture also activates `Reveal once` and fails if the protected card is not restored.

## Promo tiles

- [Small promo tile](./promo/small-promo-tile.png)
- [Marquee promo tile](./promo/marquee-promo-tile.png)

## Verification

- `npm test`
- `npm run typecheck`
- `npm run test:e2e`
- `npm run screenshots:store`
- `npm run package:chrome`
