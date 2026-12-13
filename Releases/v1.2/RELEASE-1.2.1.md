# DeSpoilerize v1.2.1 release candidate

Prepared locally on 13 December 2026. No store submission, public tag or GitHub release has been made for this build.

The candidate ZIP is held locally pending release approval. The [previous MSN test package](./README.md) is still available for comparison.

SHA-256 of the verified local archive `despoilerize-v1.2.1-chrome-web-store.zip` is `6f37b38b4188799ce37572a988efc7cc6c8936b2b52958253cf0e3a69f83ebf2`. A fresh build may have different ZIP timestamps.

## Changes since the store version

- MSN website cards and digest rows are covered, including dynamic updates and nested open shadow roots. The two additional hosts since v1.1.0 are `https://www.msn.com/*` and `https://msn.com/*`. The browser-managed Edge new tab is tracked separately in [#9](https://github.com/AnthonyPWatts/Despoilerize/issues/9).
- **Pause until** suspends one selected topic. The saved schedule, other topics and custom terms continue to work. Protection for that topic follows the normal schedule again from local midnight at the start of the chosen date. **Resume** cancels it early.
- Balanced Formula 1 detection recognises race-lead changes and spin-offs in racing context. The reported [BBC News headline](https://github.com/AnthonyPWatts/Despoilerize/issues/8) now matches without lowering the overall threshold.
- The [22-pack review](../../docs/pack-data.md) updates grids, squads and casts, removes former team memberships and adds international football wording. The Football World Cup pack now needs tournament wording. Existing settings retain their selections.
- Updated build and test dependencies for [#6](https://github.com/AnthonyPWatts/Despoilerize/issues/6). The [release index](../README.md) separates the Chrome Web Store, GitHub releases and local packages for [#7](https://github.com/AnthonyPWatts/Despoilerize/issues/7).

## Local verification

| Check | Result |
| --- | --- |
| `npm audit` | Zero reported vulnerabilities |
| `npm run typecheck` | Passed |
| `npm test -- --maxWorkers=2` | 710 passed across 17 files |
| `npm run test:e2e` | 23 passed in headless Chromium using isolated profiles and synthetic pages |
| `npm run package:chrome` | 131,882-byte ZIP. All 44 files matched the tested build. The root manifest, package metadata and lockfile agree on 1.2.1. No permission changes from 1.2.0. |

The BBC News fixture covers the original wording, reveal, an updated headline and neighbouring layout. The topic test pauses F1 while keeping tennis protected, reloads settings and resumes protection on the open page. Unit tests cover midnight and competing alarms. The build reports an advisory about `__dirname` in the Vite configurations for a future loader.

## Before submission

Use a clean Chrome or Edge profile. Extract the ZIP, open the extensions page, enable Developer mode and load the folder containing `manifest.json`. Confirm the popup reports **v1.2.1**. If testing in a profile with an existing installation, export settings first and avoid running both copies together.

1. Verify [#5 during ordinary YouTube browsing](../../README.md#youtube-home-feed-updates-and-sensitivity-regression). The signed-out live check reached a consent screen before recommendations appeared. The feed-reuse fixtures passed. Confirm unrelated recommendations remain visible after scrolling and that genuine result cards still blur.
2. Check the BBC News homepage during live coverage and try the [MSN website checks](../../README.md#msn-verification) in Edge. The original personalised feeds and store-managed upgrade were not tested in this run.
3. Set a pause on one selected topic, reopen the popup and confirm its date. Verify an early resume, and check a real local-midnight transition with the browser open or after restart.
4. Recheck pending roster announcements, particularly the remaining Ducati seat. Review the MSN permission notice and store listing before submitting.
