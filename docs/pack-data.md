# Protection-pack data

Reviewed on **13 December 2026** for the local v1.2.1 candidate. The 22 packs ship with the extension. They match text, without fetching fixtures, results, rankings or viewing history.

## How names enter and leave a pack

Use the latest confirmed roster for each competition or edition. Replace superseded lists and aliases when membership changes. Do not carry people over solely for earlier seasons. A returning participant can be added again once confirmed. Keep all participants within the latest series together so the list does not reveal eliminations. One-off injuries and late withdrawals do not indicate retirement.

Use full names or require context for ambiguous terms. A selected topic can still match older coverage by competition or programme title. A user can add an older name to custom terms or pause a selected topic until a local date.

## Motorsport

- **Formula 1.** [Formula 1's confirmed 2027 grid](https://www.formula1.com/en/latest/article/2027-f1-line-ups-confirmed-in-full-who-is-on-the-grid-for-next-season.4CSw0BzYUotJ459iJ8jEGX) has 22 drivers across 11 teams. Rafael Câmara replaces Esteban Ocon. Removed the separate Tsunoda and Sauber entries. Race-lead changes and off-track incidents now contribute to detection in racing context. Generic election races, GP surgeries and corporate spin-offs are negative examples.
- **MotoGP.** [The official 2027 rider list](https://www.motogp.com/en/news/2026/04/21/motogp-2027-rider-line-up-the-grid-is-set/1075037) identifies 21 confirmed riders after a Ducati seat opened. Added David Alonso, Daniel Holgado, Senna Agius, Nicolò Bulega and Izan Guevara. Removed departed riders and their obsolete shortcuts. Recheck the vacant seat before publication. Team names omit changeable title sponsors.

## Football

- **Premier League, Championship and Champions League.** Reviewed the [20 Premier League clubs](https://www.premierleague.com/en/news/4673099/the-202627-premier-league-season-officially-starts), [24 Championship clubs](https://www.wba.co.uk/news/202627-sky-bet-championship-line-confirmed) and [36 Champions League clubs](https://www.uefa.com/uefachampionsleague/news/02a8-216cd740d41f-fd3b45ac4a0f-1000--champions-league-league-phase-draw-all-36-teams-learn-their/) for 2026/27. The existing current lists already covered promotion and relegation. Removed former membership from all three. Coventry City, Hull City and Ipswich Town now match the Premier League alone among the two domestic packs. Burnley, West Ham and Wolves now belong to the Championship.
- **General football and England football.** Added international friendly and Nations League wording to general football. Checked the [Euro 2028 qualifying draw](https://www.uefa.com/euro2028/news/02ac-223e575c25a1-f2bcf1856137-1000--uefa-euro-2028-qualifying-draw-made/) and the FA’s [men’s](https://www.englandfootball.com/articles/2026/Sep/11/when-are-england-men-playing-in-2026-27-season-20260911) and [women’s](https://www.englandfootball.com/articles/2026/Oct/19/when-are-england-women-playing-in-the-2026-27-season-20260911) international windows. England, Three Lions and Lionesses remain recognised. The rules use competition and result wording instead of a list of dates and opponents. Scores such as 2:1 still match. Kick-off times such as 19:45 no longer count as scorelines.
- **Football World Cup.** Kept the original settings key `world-cup-2026`. Replaced the completed 2026 participant list and generic knockout-stage keywords with tournament wording including Women's World Cup and FIFAWWC. Country-only headlines can now be missed. This avoids matching unrelated national news and keeps the existing selection useful for 2027.

## Rugby, cricket and tennis

- **Rugby union and Six Nations.** Reviewed tournament, team and format terms. There is no season-specific player list in either pack. **Rugby league** now covers the 15 men's [2027 Super League clubs](https://www.superleague.co.uk/article/6787/), including London Broncos.
- **Cricket and The Ashes.** Reviewed formats, score patterns and series terms. No seasonal rosters in these packs. **England cricket** uses the [ECB’s 30 central and nine development contracts](https://www.ecb.co.uk/news/4590808/england-men-central-contracts-announced-for-2026-2027) and the [women’s January camp](https://www.ecb.co.uk/news/4618294/england-women-name-redball-training-squad-for-january-camp) including the five named absentees. Removed September-only selections and [retired internationals](https://www.skysports.com/cricket/news/13592978/england-cricket-central-contracts-shoaib-bashir-ollie-pope-deals-renewed-as-henry-crocombe-jordan-cox-sign-for-two-years). This is representative coverage across formats, not a prediction of any match squad.
- **Tennis.** Compared the [men’s year-end top ten](https://tiebreaknews.com/news/atp-year-end-rankings-2026-zverev-top-10-fils-tiafoe-jodar.html) with the [WTA year-end list](https://www.wtatennis.com/news/4610892). Added Arthur Fils and Rafael Jódar. Retired-player shortcuts for Federer, Nadal and Murray have been removed. Other active players can remain outside the top ten. **Wimbledon and Grand Slams** use event and court terms without draw-specific names.

## US sport and entertainment

- **NFL and NBA.** Reviewed the [NFL directory](https://www.nfl.com/teams/) and [NBA season teams](https://www.nba.com/2026-27-season-preview/teams). The existing lists contain 32 and 30 teams respectively. Full franchise names help distinguish ambiguous nicknames.
- **Reality TV.** Programme titles and result wording only. **[The Traitors](traitors-pack.md)** keeps the latest confirmed UK civilian and celebrity casts separately. Removed the 2025 celebrity cast and its unique short names. **[Big Brother](big-brother-pack.md)** already had no 2025 cast. Added [two 2026 late entrants](https://www.tvzoneuk.com/post/bigbrother2026-lateentrants) with programme context.

## Verification

[Pack tests](../tests/packData.test.ts) check list sizes, uniqueness, actual matching, retired entries, aliases and unrelated words. [Scoring tests](../tests/scoring.test.ts) include live race phrasing. [Browser fixtures](../tests/e2e/extension-smoke.spec.ts) cover supported sites and independent topic pauses. Invented test headlines are examples only. Before release, recheck newly confirmed line-ups and test normal browsing separately from fixtures.
