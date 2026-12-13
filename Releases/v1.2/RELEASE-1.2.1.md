# DeSpoilerize v1.2.1 release candidate

Prepared locally on 13 December 2026. No store submission, public tag or GitHub release has been made for this build.

The candidate ZIP is held locally pending release approval. The [previous MSN test package](./README.md) is still available for comparison.

SHA-256 of the verified local archive `despoilerize-v1.2.1-chrome-web-store.zip` is `b094453b7049099d1ae4d325e5b2aab8187643c9b2a455306e8a1c2e54acd431`. A fresh build may have different ZIP timestamps.

## Changes since the store version

- [#9](https://github.com/AnthonyPWatts/Despoilerize/issues/9) adds [page status](../../README.md#is-this-page-being-filtered) to the popup, toolbar icon and tooltip. **Filtering this page** requires confirmation from the current document. The global session stays visible separately. **Reveal page** is disabled without confirmation.
- MSN website cards and digest rows are covered, including dynamic updates and nested open shadow roots. The two additional hosts since v1.1.0 are `https://www.msn.com/*` and `https://msn.com/*`. Edge’s built-in new tab remains outside coverage. Settings explain how to hide its feed and link to the MSN website.
- **Pause until** suspends one selected topic. The saved schedule, other topics and custom terms continue to work. Protection for that topic follows the normal schedule again from local midnight at the start of the chosen date. **Resume** cancels it early.
- Balanced Formula 1 detection recognises race-lead changes and spin-offs in racing context. The reported [BBC News headline](https://github.com/AnthonyPWatts/Despoilerize/issues/8) now matches without lowering the overall threshold.
- The [22-pack review](../../docs/pack-data.md) updates grids, squads and casts, removes former team memberships and adds international football wording. The Football World Cup pack now needs tournament wording. Existing settings retain their selections.
- Updated build and test dependencies for [#6](https://github.com/AnthonyPWatts/Despoilerize/issues/6). The [release index](../README.md) separates the Chrome Web Store, GitHub releases and local packages for [#7](https://github.com/AnthonyPWatts/Despoilerize/issues/7).

## Local verification

| Check | Result |
| --- | --- |
| `npm audit` | Zero reported vulnerabilities |
| `npm run typecheck` | Passed |
| `npm test -- --maxWorkers=2` | 714 passed across 18 files |
| `npm run test:e2e` | 25 passed in headless Chromium using isolated profiles and synthetic pages |
| `npm run package:chrome` | 133,660-byte ZIP. All 46 files matched the tested build. The root manifest, package metadata and lockfile agree on 1.2.1. No permission changes from 1.2.0. |

The Chromium suite opens the actual toolbar popup, ends a session and checks that hidden cards are revealed. A second test keeps the popup visible across navigation, reloads and tab changes. It checks the tooltip and **Reveal page** on a clean page with zero matches, a disabled site, a browser page and an unsupported website. Unit tests simulate withheld access, silent tabs, malformed replies and a late reply during navigation.

In headless Edge 159.0.4402.55, synthetic feeds at `www.msn.com/en-gb` and `msn.com/en-us` each hid two test stories and showed **Filtering this page**. The same fixture on a disabled BBC site showed **Filtering is off for this site**. The initial run used a temporary profile. Its sign-in state was not verified.

The BBC News fixture covers the original wording, reveal, an updated headline and neighbouring layout. The topic test pauses F1 while keeping tennis protected, reloads settings and resumes protection on the open page. Unit tests cover midnight and competing alarms. The build reports an advisory about `__dirname` in the Vite configurations for a future loader.

### Browser checks for [#9](https://github.com/AnthonyPWatts/Despoilerize/issues/9)

Headless Edge 159.0.4402.55 and Chromium 148.0.7778.96 loaded the unpacked candidate in temporary profiles. Each browser’s extension settings controlled access to `www.msn.com`. The global session stayed on throughout. After each change, the same MSN fixture was reloaded and the toolbar popup opened. The tooltip matched the popup, and the icon data sent to the browser matched the packaged icons.

| Browser site access | Popup and tooltip | Toolbar icon | Reveal page | Stories hidden |
| --- | --- | --- | --- | --- |
| Allowed | Filtering this page | Enabled | Enabled | 2 |
| Withheld | Can’t confirm filtering | Disabled | Disabled | 0 |
| Restored | Filtering this page | Enabled | Enabled | 2 |

Edge reported a signed-in, unmanaged en-GB profile with sync off before and after the live comparison. The built-in new tab at `ntp.msn.com` had no separate MSN website frame. The scanner did not reply, the icon stayed neutral and **Reveal page** was disabled. On [MSN UK](https://www.msn.com/en-gb), the top-level scanner confirmed filtering and the icon and **Reveal page** were enabled. A consent prompt blocked access to **Page settings**. No consent choice was made. These checks establish scanner availability, not personalised feed detection.

## Before submission

Use a clean Chrome or Edge profile. Extract the ZIP, open the extensions page, enable Developer mode and load the folder containing `manifest.json`. Confirm the popup reports **v1.2.1**. If testing in a profile with an existing installation, export settings first and avoid running both copies together.

1. Verify [#5 during ordinary YouTube browsing](../../README.md#youtube-home-feed-updates-and-sensitivity-regression). The signed-out live check reached a consent screen before recommendations appeared. The feed-reuse fixtures passed. Confirm unrelated recommendations remain visible after scrolling and that genuine result cards still blur.
2. Check the BBC News homepage during live coverage and try the [MSN website checks](../../README.md#msn-verification) in Edge. The original personalised feeds and store-managed upgrade were not tested in this run.
3. Set a pause on one selected topic, reopen the popup and confirm its date. Verify an early resume, and check a real local-midnight transition with the browser open or after restart.
4. Recheck pending roster announcements, particularly the remaining Ducati seat. Review the MSN permission notice and [draft store copy](./STORE-LISTING-1.2.1.md) before submitting.
5. If an organisation-managed Edge test profile is available, compare its built-in new tab with the MSN website and record any differences in feed settings or accessible frames.
