# Chrome Web Store draft for v1.2.1

## Short description

Spoiler protection for sport and entertainment browsing.

## Detailed description

Catching up on a race, a match or last night’s episode? DeSpoilerize blurs likely spoilers in headlines and cards on supported websites.

Choose topics such as Formula 1, football, tennis, Big Brother and The Traitors. Add your own names or phrases and choose Gentle, Balanced or Lockdown sensitivity. Lockdown can also hide mentions of a topic without an explicit result.

- Set weekend, daily or custom hours, or leave protection on all the time.
- Pause one topic until a date you choose while keeping the others active.
- Choose “I’m caught up” to end a session without changing your saved schedule.
- Reveal one item or all hidden items on the page.
- Turn filtering off for individual websites.

### Check the current page

Open the toolbar popup or hover over the icon. “Filtering this page” means the scanner is running, even if it has found nothing to hide. The popup shows your global session separately. If it says “Can’t confirm filtering”, assume spoilers may be visible. On a supported site, check the extension’s site access and reload the tab.

Supported websites include Google Search, Google News, BBC, The Guardian, YouTube and MSN. The built-in MSN feed on Edge’s new tab is outside coverage. Open the MSN website separately and check the popup there.

### Privacy and limits

Page text is checked locally. There’s no account, tracking or remote analysis. Preferences can sync through your browser account. You can export your settings to a file.

Detection uses text and bundled topic data. It can miss spoilers or hide unrelated stories. It can’t recognise faces or read text inside images. It doesn’t track what you’ve watched.

### New in v1.2.1

Check filtering on the current page, browse MSN on the web, pause individual topics and use updated sport and entertainment rules.

## Reviewer notes

- **Storage** saves schedules, overrides, topic choices, pause dates, custom terms, sensitivity and site preferences.
- **Alarms** apply scheduled changes and resume paused topics.
- **Site access** covers nine HTTPS host patterns. The two additions since v1.1.0 are `www.msn.com` and `msn.com`. The page check uses the existing content script. It adds no permissions, URL history or remote code.

To check coverage, choose **Always on** and select Formula 1. Open the MSN website and look for **Filtering this page**. Disable MSN in **Supported sites** and check the popup again. **Reveal page** should now be unavailable. Visit an unsupported site and confirm there is no active filtering indication even while the global session is on.
