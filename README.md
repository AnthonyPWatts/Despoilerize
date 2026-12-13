# DeSpoilerize

**DeSpoilerize** is a local-first browser extension that hides likely catch-up spoilers while spoiler protection is active.

Choose the shows and sports you're catching up on: Big Brother, The Traitors, other reality TV, Formula 1, football and more.

## Install DeSpoilerize

On 13 December 2026 the [Chrome Web Store](https://chromewebstore.google.com/detail/despoilerize/ekckhdeeoilbnocmcpnhbcocbapjpmof) listed **v1.1.0** and displayed 28 September 2026 as the update date. The latest [GitHub release](https://github.com/AnthonyPWatts/Despoilerize/releases/latest) was **v0.5.4**. Install from the store in Chrome or Microsoft Edge for automatic updates.

## Local release candidate

**v1.2.1** adds [current-page filtering status](#is-this-page-being-filtered), optional MSN website support, per-topic pauses, live Formula 1 protection and updated topic data. See the [candidate notes and test instructions](./Releases/v1.2/RELEASE-1.2.1.md). This build has not been submitted or published. The [v1.2.0 MSN test build](./Releases/v1.2/README.md) remains available separately.

## See it in use

Real YouTube results in a fresh, signed-out Chrome profile. Both examples use **Lockdown**, which hides matching topics as well as explicit spoilers. **Reveal once** restores one item while the others stay protected.

**Reality TV — Big Brother:** the viewer has chosen to reveal an episode 11 clip; episode 12 stays protected. Both are from the same 2026 UK series. DeSpoilerize does not track watched episodes or filter by upload date.

![A Big Brother episode 11 clip deliberately revealed while episode 12 stays protected](./Releases/v1.1/screenshots/live/08-big-brother-reveal-once.png)

**Sport — Formula 1:** one highlights video is revealed while the other race clips remain hidden.

![A real YouTube thumbnail revealed while the remaining Formula 1 results stay blurred](./Releases/v1.1/screenshots/live/03-youtube-reveal-once.png)

See the [before-and-after screenshots, toolbar popup and settings](./Releases/v1.1/screenshots/live/README.md). These are direct browser captures with real thumbnails, captured on 27 September 2026.

## What this version does

- Chrome/Edge Manifest V3 extension
- Compact popup for current protection state, quick toggle, page reveal, and settings navigation
- Temporary popup overrides that return to the saved schedule without replacing it
- **I'm caught up** ends the current protection session and automatically resumes at the next scheduled start
- Settings page for schedule, sensitivity, topic, custom term, supported-site filtering, export/import, and reset configuration
- Browser alarm support for scheduled protection transitions
- Sensitivity modes: Gentle, Balanced, Lockdown
- Grouped protection packs for sport and Reality TV topics
- Custom protected terms
- Per-site filtering toggles for supported sites
- Headline/card scanning
- Thumbnail/card blurring
- Reveal once
- Reveal all on current page
- MutationObserver support for dynamic feeds
- Friendlier hidden-card reason text

## Is this page being filtered?

In v1.2.1, hover over the toolbar icon or open the popup. **Filtering this page** means the main document has run a scan and is watching for changes. You can see this even when nothing has been hidden. The scanner can still miss spoilers.

The **Global session** panel shows your schedule and temporary overrides across sites. A session can be on while the page in front of you is unprotected.

| Popup message | What to do |
| --- | --- |
| Checking this page… | Wait for the page to load. |
| Can’t confirm filtering | Treat the page as unprotected. If it’s a supported website, check extension site access and reload the tab. |
| This page isn’t supported | Check the [supported sites](#supported-sites). |
| Filtering is off for this site | Choose **Manage sites** to turn it back on. |
| All topics paused or No topics selected | Choose **Manage topics** to resume or select a topic. Custom terms can still run on their own. |
| Protection is off | Check the next session or start protection from the popup. |

After upgrading, reload any supported tabs you already had open and check for **Filtering this page**. Old blurs can remain visible even when the new scanner has not started.

**Reveal page** is only available while filtering is confirmed. You can always change the schedule and open settings.

### Edge new tab

Edge’s built-in MSN feed can show spoilers even when filtering works on the MSN website. To keep your search box and quick links but hide the feed, open **Page settings** (the cog on a new tab) and turn **Show feed** off or choose **Content off**. The controls vary by version and organisation.

For the website, choose **Settings → Supported sites → Allow MSN**, approve access in your browser, then [open MSN](https://www.msn.com/) and check the popup. DeSpoilerize leaves your new tab and browser settings alone.

## Pausing one topic

In **Manage protection → Topics to protect**, choose **Pause until** beside a selected topic. For example, set Formula 1 to 15 January to leave tennis and other topics running. The pause expires at the start of 15 January in the browser’s local time. Your normal schedule still applies, so a weekend-only schedule waits for the next active weekend.

The popup lists paused topics. Choose **Resume** in settings to cancel a pause early. Unchecking a topic removes its pause. Other selected topics and custom terms can still match the same story. Pause dates follow the existing settings sync and export behaviour.

## Ending a protection session

Select **I'm caught up** in the popup or beside the protection schedule in settings when you have finished watching. Protection ends immediately, including on pages already open. Your topics, sensitivity and schedule stay unchanged.

For **Every weekend**, protection stays off for the rest of this weekend and resumes next Saturday. Daily and custom schedules resume at their next scheduled start. The popup and settings show when protection will return. **Return to schedule** cancels the ended-session state if you change your mind; choosing a different schedule also clears it.

With **Always on** or manual protection, there is no next scheduled session. Protection stays off until you turn it back on. The button is disabled when there is no active session to end.

## Privacy stance

This version is local-first.

- No account
- No server
- No AI API
- No analytics
- Page content is scanned locally in the browser

## Install for local development

```bash
npm install
npm run build
```

Then in Chrome or Edge:

1. Open `chrome://extensions` or `edge://extensions`
2. Enable Developer mode
3. Click **Load unpacked**
4. Select the generated `dist` folder

## Development

```bash
npm run dev
```

Then reload the extension from the browser's extensions page after each rebuild.

## Tests

```bash
npm test
npm run typecheck
```

For browser-level extension smoke checks:

```bash
npx playwright install chromium
npm run test:e2e
```

The e2e smoke suite builds the extension and checks schedule/sensitivity settings, options-page auto-save behaviour, popup state summaries, and content-script hide/reveal/settings refresh behaviour in Chromium. YouTube checks include delayed card hydration, unchanged card/thumbnail geometry when hiding and revealing, and reveal controls following responsive layouts, scrolling and feed changes.

## Chrome Web Store package

```bash
npm run package:chrome
```

This builds the extension and creates a Chrome/Edge-compatible ZIP under `Releases/v1.2` with `manifest.json` at the archive root. Packaging does not submit or publish the extension.

Release packages and store listing assets are kept under [`Releases`](./Releases/).

## Chrome Web Store screenshots

```bash
npm run screenshots:store
```

This builds and loads the extension in a new, signed-out Chrome for Testing profile, then captures public YouTube searches for Formula 1 and Big Brother with protection off, protection on, and one result revealed. It also captures the settings and actual toolbar popup. Personal profiles, cookies and browsing history are never reused.

The eight page images are 1280 × 800 captures; the toolbar popup details retain their native size. The browser's tab strip and address bar are outside these captures. See the [screenshot gallery and capture record](./Releases/v1.1/screenshots/live/README.md) for sources, verification and a suggested store selection covering both reality TV and sport.

The command requires internet access and fails if the required thumbnails, signed-out state or protection behaviour cannot be verified. YouTube results and layouts can change, so inspect each new capture before submission. The older [`generate-store-screenshots.mjs`](./scripts/generate-store-screenshots.mjs) remains available to reproduce the historical synthetic examples; it is no longer the store screenshot command.

## Current limitations

- Required site access covers Google Search, Google News, BBC, YouTube and The Guardian. The two MSN hosts and the scripting permission used to register the MSN scanner are optional.
- The scanner is intentionally aggressive in Lockdown mode.
- Automated site checks use synthetic fixtures; broader real browsing checks remain useful as supported sites change their layouts.
- It does not yet use official race calendars or event windows.
- It does not yet provide a dedicated "safe route to highlights" workflow.

## Suggested manual test

1. Build and load the extension.
2. Open settings and choose a protection schedule.
3. Set sensitivity to Lockdown.
4. Confirm settings changes save automatically without a separate save step.
5. Visit YouTube, Google News, BBC Sport, The Guardian or Google Search. For MSN, [allow access first](#msn-verification).
6. Search or browse for protected topics such as F1, Football World Cup, or Reality TV.
7. Confirm likely spoiler cards are blurred while safe preview/how-to-watch pages remain usable in Balanced mode.
8. Use Reveal once or Reveal all on page.
9. During an active session, select **I'm caught up**. Confirm open pages reveal, the saved schedule stays selected, and the next protection time moves to the next session. Reopen the popup to confirm the choice persists, then use **Return to schedule** to restore the schedule.

### YouTube home grid regression

For [issue #4](https://github.com/AnthonyPWatts/Despoilerize/issues/4), test in the browser used for normal YouTube browsing after rebuilding and reloading the unpacked extension:

1. Enable Formula 1 protection, choose Lockdown, and ensure protection is active.
2. Refresh the YouTube home page with a matching highlights card in the feed. Check that its thumbnail and metadata are blurred within one normal tile, with neighbouring cards still beside it.
3. Resize the window, expand/collapse YouTube's sidebar, and scroll the feed. Confirm reveal controls remain on their card, fit within it, and are clickable.
4. Select **Reveal once**. Confirm the card and its neighbours keep their sizes and positions, and other matching cards remain hidden.
5. Refresh, then select **Reveal all on page**. Confirm the grid stays in place, all currently hidden cards are revealed, and their controls disappear. Also check the popup's page-reveal control.
6. Browse to another YouTube page and load more recommendations. Confirm controls do not remain where removed cards used to be.

The automated layout fixture uses synthetic content and parent-dependent tile widths to reproduce the original expansion. It is not a capture of YouTube's live DOM. Check embedded thumbnail text at normal size during the live smoke test; blur reduces readability but cannot guarantee that every large word or recognisable image is concealed.

### YouTube home feed updates and sensitivity regression

For [issue #5](https://github.com/AnthonyPWatts/Despoilerize/issues/5), use the current development build and reload the YouTube tab once after reloading the extension:

1. Enable Formula 1 protection and choose Balanced. Browse and scroll the home feed. Unrelated athletics and music recommendations should remain visible beside protected F1 result cards.
2. Without refreshing the page, switch between Lockdown, Balanced and Gentle. Topic-only F1 cards should clear when leaving Lockdown; clear result cards should remain protected in Balanced. Re-enable Lockdown and confirm protection returns.
3. Disable and re-enable Formula 1, YouTube filtering, and protection itself. Existing cards should respond without a page refresh.
4. Reveal a protected card and continue browsing. The reveal should survive metadata updates for the same video, but a different video reusing its card must be assessed independently.

Synthetic browser regressions reproduce card reuse, accessible-label updates and settings changes. A page refresh cleared the original reported false positives, but their exact live DOM update sequence was not captured.

### YouTube Shorts regression

After rebuilding and reloading the unpacked extension, reload the YouTube tab:

1. Choose **Always on** and **Lockdown**, then add one distinctive Short title as a custom protected term.
2. Open that Short and confirm it is blurred. Scroll to unrelated Shorts and confirm their blur and warning controls clear.
3. Return to the protected Short and select **Reveal once**. Visit another video, then return; the deliberate reveal should be remembered until the page is reloaded.
4. Visit a different protected Short. Confirm it is still hidden, including when it has the same title as a revealed video.
5. Repeat using **Reveal all on page**. Later protected videos should still be hidden.
6. Check several quick scrolls and, when available, an advert between videos. Confirm warning controls do not carry over to unrelated content.

The browser regressions also cover metadata arriving in stages, player replacement and like-count changes. Live checks cover the current YouTube layout; the synthetic fixtures do not represent every layout or network condition.

## Supported Sites

This version only runs on sites covered by the extension's host permissions:

- Google Search
- Google News
- BBC
- The Guardian
- Optional MSN website (`www.msn.com` and `msn.com`, including regional paths such as `/en-gb`)
- YouTube

### MSN verification

MSN support in local builds scans story cards and digest rows, including headlines inside nested open shadow roots. It follows newly inserted cards and lazy component upgrades, blurs complete cards without changing their grid placement, and supports the existing reveal and per-site filtering controls. See [Edge new tab](#edge-new-tab) for the separate built-in feed. Closed shadow roots and text burnt into images cannot be read.

In **Settings → Supported sites**, choose **Allow MSN** and approve the browser prompt. Reload open MSN tabs. **Filter** controls the synced site preference. **Remove MSN access** revokes permission in this browser. Importing settings cannot grant access.

1. Choose **Always on**, enable Formula 1 and set sensitivity to Balanced. Browse MSN home, sport and entertainment feeds. Result headlines and thumbnails should blur together; previews and unrelated stories should remain visible.
2. Scroll to load more stories and let the lead-story carousel advance. Check that new matching cards are protected and removed cards leave no warning controls behind.
3. Use **Reveal once**, then **Reveal all on page**. Confirm the layout stays in place and deliberately revealed stories stay visible during feed updates.
4. Toggle MSN filtering, protection and sensitivity in settings without refreshing the page. Existing cards should respond; selecting **I'm caught up** should clear current protection.
5. Return to the active schedule and confirm MSN is filtering again. Choose **Remove MSN access**. Existing blurs should clear on MSN and the popup should no longer confirm filtering. Reload MSN, then check that a supported BBC or YouTube page still filters. Declining **Allow MSN** should leave other sites and saved settings unchanged.

Automated MSN checks use synthetic fixtures based on the open shadow-root structure inspected on 29 October 2026. They cover card and digest selection, dynamic feeds, reveal controls, settings changes and layout. They do not cover every personalised feed or browser new-tab surface.

## Protection Packs

The [13 December 2026 review](./docs/pack-data.md) covers all 22 packs. Current rosters replace older line-ups. The extension uses bundled text rules and has no live fixture feed. The Football World Cup pack keeps existing selections and now requires tournament wording instead of matching individual countries.

The options page now supports grouped protection packs, including:

- Motorsport: Formula 1, MotoGP
- Football: general football, Football World Cup, Premier League, Championship, Champions League, England football
- Rugby: rugby union, Six Nations, rugby league
- Cricket: cricket, England cricket, The Ashes
- Tennis: tennis, Wimbledon, Grand Slams
- US sports: NFL, NBA
- Entertainment: Reality TV, The Traitors, Big Brother

**The Traitors** has a dedicated pack covering UK and Celebrity Traitors, including the 21 announced celebrities for 2026 and the UK series-four contestants. It recognises cast names, banishments, murders, recruitment, role reveals and finale spoilers. Select **Entertainment → The Traitors** in settings; changes save automatically. See [coverage, sources and sensitivity guidance](./docs/traitors-pack.md).

**Big Brother** has a dedicated UK pack with 16 launch housemates and two later entrants from 2026, verified full names and aliases, nominations, evictions, departures and twist wording. Select **Entertainment → Big Brother** independently of the broader Reality TV pack. Common first names require programme context. See [coverage, sources and sensitivity guidance](./docs/big-brother-pack.md).

## Custom protected terms

Custom terms can protect topics that do not yet have a dedicated pack. Add one show, contestant, team, event, or phrase per line. Good examples are:

- `Survivor`
- `Love Island final`
- `Strictly dance-off`
- Current contestant names
- A one-off event you plan to catch up on later

Use distinctive terms where possible. Very broad words such as `winner` or `final` can hide unrelated pages.
