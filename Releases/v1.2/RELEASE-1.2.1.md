# DeSpoilerize v1.2.1 release candidate

Prepared locally on 13 December 2026. No store submission, public tag or GitHub release has been made for this build.

The candidate ZIP is held locally pending release approval. The [previous MSN test package](./README.md) is still available for comparison.

SHA-256 of the verified local archive `despoilerize-v1.2.1-chrome-web-store.zip` is `6702846777c24e881b9bd1920c2b089ada8314ab4d2c497acb4d77e6f0bb6c55`. A fresh build may have different ZIP timestamps.

## Changes since the store version

- [#9](https://github.com/AnthonyPWatts/Despoilerize/issues/9) adds [page status](../../README.md#is-this-page-being-filtered) to the popup, toolbar icon and tooltip. **Filtering this page** requires confirmation from the current document. The global session stays visible separately. **Reveal page** is disabled without confirmation.
- MSN website filtering is optional. In **Settings → Supported sites**, choose **Allow MSN**, approve access and reload open MSN tabs. The scanner covers story cards and digest rows, including dynamic updates and nested open shadow roots. **Remove MSN access** revokes permission in this browser. Edge’s built-in new tab remains outside coverage.
- **Pause until** suspends one selected topic. The saved schedule, other topics and custom terms continue to work. Protection for that topic follows the normal schedule again from local midnight at the start of the chosen date. **Resume** cancels it early.
- Balanced Formula 1 detection recognises race-lead changes and spin-offs in racing context. The reported [BBC News headline](https://github.com/AnthonyPWatts/Despoilerize/issues/8) now matches without lowering the overall threshold.
- The Formula 1 pack now requires another F1 clue when a headline or channel mentions “FIA”, “sprint” or “sprint race”. This reduces false positives on rally and athletics videos. A sprint result with no other F1 context may stay visible.
- The [22-pack review](../../docs/pack-data.md) updates grids, squads and casts, removes former team memberships and adds international football wording. The Football World Cup pack now needs tournament wording. Existing settings retain their selections.
- Updated build and test dependencies for [#6](https://github.com/AnthonyPWatts/Despoilerize/issues/6). The [release index](../README.md) separates the Chrome Web Store, GitHub releases and local packages for [#7](https://github.com/AnthonyPWatts/Despoilerize/issues/7).

## Local verification

| Check | Result |
| --- | --- |
| `npm audit` | Zero reported vulnerabilities |
| `npm run typecheck` | Passed |
| `npm test -- --maxWorkers=2` | 727 passed across 18 files |
| `npm run test:e2e` | 26 passed in headless Chromium using isolated profiles and synthetic pages |
| `npm run package:chrome` | 134,993-byte ZIP. All 46 files matched the tested build. The root manifest, package metadata and lockfile agree on 1.2.1. Required permissions and static content scripts match v1.1.0. |

The Chromium suite opens the actual toolbar popup, ends a session and checks that hidden cards are revealed. A second test keeps the popup visible across navigation, reloads and tab changes. It checks the tooltip and **Reveal page** on a clean page with zero matches, a disabled site, a browser page and an unsupported website. Unit tests simulate withheld access, silent tabs, malformed replies and a late reply during navigation.

Before MSN became optional, in headless Edge 159.0.4402.55, synthetic feeds at `www.msn.com/en-gb` and `msn.com/en-us` each hid two test stories and showed **Filtering this page**. The same fixture on a disabled BBC site showed **Filtering is off for this site**. The initial run used a temporary profile. Its sign-in state was not verified.

The BBC News fixture covers the original wording, reveal, an updated headline and neighbouring layout. The topic test pauses F1 while keeping tennis protected, reloads settings and resumes protection on the open page. Unit tests cover midnight and competing alarms. The build reports an advisory about `__dirname` in the Vite configurations for a future loader.

### Browser checks for [#9](https://github.com/AnthonyPWatts/Despoilerize/issues/9)

These checks preceded the switch to optional MSN access. Headless Edge 159.0.4402.55 and Chromium 148.0.7778.96 loaded the unpacked candidate in temporary profiles. Each browser’s extension settings controlled access to `www.msn.com`. The global session stayed on throughout. After each change, the same MSN fixture was reloaded and the toolbar popup opened. The tooltip matched the popup, and the icon data sent to the browser matched the packaged icons.

| Browser site access | Popup and tooltip | Toolbar icon | Reveal page | Stories hidden |
| --- | --- | --- | --- | --- |
| Allowed | Filtering this page | Enabled | Enabled | 2 |
| Withheld | Can’t confirm filtering | Disabled | Disabled | 0 |
| Restored | Filtering this page | Enabled | Enabled | 2 |

Edge reported a signed-in, unmanaged en-GB profile with sync off before and after the live comparison. The built-in new tab at `ntp.msn.com` had no separate MSN website frame. The scanner did not reply, the icon stayed neutral and **Reveal page** was disabled. On [MSN UK](https://www.msn.com/en-gb), the top-level scanner confirmed filtering and the icon and **Reveal page** were enabled. A consent prompt blocked access to **Page settings**. No consent choice was made. These checks establish scanner availability, not personalised feed detection.

### Live YouTube Home checks for [#5](https://github.com/AnthonyPWatts/Despoilerize/issues/5)

On 13 December 2026, headless Chromium 148.0.7778.96 loaded the unpacked candidate in a disposable, signed-out profile. YouTube History was enabled in that profile to generate real recommendations. The checks used an active session with Formula 1 as the only topic and no custom terms.

The first run exposed two false positives. “FIA” in a rally channel name combined with “crashes” in a title in Balanced. A channel called “Sprint & Beyond” triggered Lockdown on athletics videos. Scoring tests reproduced both from the text alone. Scanner tests also cover replacing a hidden F1 video with each unrelated recommendation.

With the revised rules, both exact videos stayed visible in live YouTube search in Balanced and Lockdown. Genuine F1 result cards still blurred in Balanced. On Home, the scanner processed 155 distinct recommendations in view during a Balanced scroll. The two blurred cards were F1 crash videos. Music and athletics recommendations stayed visible alongside them.

Switching Home topics reused previously blurred cards twice in Balanced and four times in Lockdown. All six replacements cleared. A genuine F1 sprint video remained protected in the Sprinting feed in Lockdown. Changing sensitivity, switching the topic, site and session off and on, and revealing one item worked without a reload. The original personalised feed could not be recreated exactly.

### Upgrade from v1.1.0

On 13 December 2026, headless Chromium 148.0.7778.96 and Edge 159.0.4402.55 loaded the archived v1.1.0 ZIP unpacked in disposable profiles. After saving preferences, each check replaced the unpacked files with the verified v1.2.1 candidate in the same directory, reloaded the extension in Developer mode and confirmed the extension ID stayed the same. Both browsers covered the seven original hosts, open tabs, MSN default access and browser restart with local fixtures. Chromium also covered restricted access, backups, topic pauses and timed sessions. [Chromium treats an unpacked reload as an update](https://developer.chrome.com/docs/extensions/reference/api/runtime#unpacked-extension-behavior).

| Check | Result |
| --- | --- |
| Settings and backups | Topics, sensitivity, custom terms, disabled sites and schedules survived the upgrade and browser restart. A v1.1.0 export restored the original settings in v1.2.1. |
| Sessions and alarms | Timed on and off overrides on a custom schedule and the daily **I'm caught up** state retained their alarm times. **Return to schedule** restored filtering. A short timed pause expired and filtering resumed on the same open BBC page. |
| Topic pause after upgrade | The popup showed the saved date after restart. Early resume restored the previous settings. |
| Original sites | Both Google Search hosts, Google News, both BBC hosts, The Guardian and YouTube each hid the test spoiler before the upgrade, after a reload and after restart. The seven grants, storage and alarms were unchanged. Neither MSN host nor scripting was granted. |
| Restricted access | A profile restricted to The Guardian kept that choice across upgrade and restart. YouTube and both MSN hosts stayed blocked. |
| Tabs already open | The new scanner could not confirm filtering until those tabs were refreshed. Previously blurred cards could still look protected. Reload open tabs after upgrading and check the popup. |

### Optional MSN access

The two MSN hosts and `scripting` use [optional permissions](https://developer.chrome.com/docs/extensions/reference/api/permissions). Installation, upgrade and settings import do not request them. **Filter** is a synced preference. Browser permissions stay separate.

On 13 December 2026, Chrome for Testing 148.0.7778.96 and Edge 159.0.4402.55 displayed the native permission prompt in separate disposable profiles. Each test upgraded the unpacked v1.1.0 build first, with no MSN grants. The prompt named only `msn.com` and `www.msn.com`. Windows UI Automation invoked the actual **Deny** and **Allow** buttons in the hidden test browser. The BBC and YouTube fixtures each hid one spoiler at every step. The v1.1.0 settings stayed unchanged.

| Step | Hidden stories on each MSN host |
| --- | --- |
| After upgrade, before opting in | 0 |
| Deny access | 0 |
| Request again and allow access | 2 |
| Remove MSN access | 0 |

Separate restart tests used disposable profiles with the two site grants preloaded. After opt-in, both sites filtered again after restart without reopening Settings. Removing one host narrowed the registration in Chromium. Revoking access cleared the open pages, returned their status to **Can’t confirm filtering** and survived a restart. The regular Playwright suite still simulates a decline.

### Packed upgrade

Chrome for Testing packed both versions with one disposable signing key. Both CRX3 signatures and the shared test extension ID were verified. All 44 files in v1.1.0 and 46 files in v1.2.1 matched their respective ZIPs byte for byte. The automated file drop displayed **Drop to install**, but Chrome reported **No dragged path**. Neither package was installed. The [packed upgrade](https://developer.chrome.com/docs/extensions/develop/concepts/permission-warnings#update-permissions) and store delivery remain unverified. Chromium [exempts unpacked installations from its permission increase check](https://github.com/chromium/chromium/blob/148.0.7778.96/chrome/browser/extensions/chrome_extension_registrar_delegate.cc#L487-L541).

## Before submission

Use a clean Chrome or Edge profile. Extract the ZIP, open the extensions page, enable Developer mode and load the folder containing `manifest.json`. Confirm the popup reports **v1.2.1**. If testing in a profile with an existing installation, export settings first and avoid running both copies together.

1. In a separate disposable Chromium profile, install the locally signed v1.1.0 CRX and enable protection. Drop the v1.2.1 CRX signed with the same test key onto the extensions page without removing v1.1.0. Confirm the extension stays enabled without a new site prompt, reload a supported page and check filtering. MSN should remain off until explicitly allowed. Finalise the [draft store copy](./STORE-LISTING-1.2.1.md).
2. Check the BBC News homepage during live coverage and try the [MSN website checks](../../README.md#msn-verification) in Edge on a personalised feed.
3. Check a topic pause across a real local midnight. Recheck pending roster announcements, particularly the remaining Ducati seat.
4. If an organisation-managed Edge test profile is available, compare its built-in new tab with the MSN website and record any differences in feed settings or accessible frames.
