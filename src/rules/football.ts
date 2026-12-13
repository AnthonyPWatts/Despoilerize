import type { RulePack } from "../shared/types";
import {
  championshipClubs2026, championsLeagueClubs2026,
  footballRegexes, footballSafeTerms, footballSpoilerTerms, premierLeagueClubs2026
} from "./vocab/football";

export const footballRulePack: RulePack = {
  id: "football",
  label: "General football",
  group: "Football",
  description: "General football headlines and score/result language.",
  entities: [
    "football",
    "fa cup",
    "league cup",
    "carabao cup",
    "euros",
    "euro 2028",
    "european qualifiers",
    "nations league",
    "international friendly",
    "international friendlies",
    "women's world cup",
    "world cup qualifier",
    "uefa",
    "fifa"
  ],
  spoilerTerms: footballSpoilerTerms,
  safeTerms: footballSafeTerms,
  regexes: footballRegexes
};

export const premierLeagueRulePack: RulePack = {
  id: "premier-league",
  label: "Premier League",
  group: "Football",
  description: "Premier League clubs and results.",
  entities: [
    "premier league",
    ...premierLeagueClubs2026,
    "man city",
    "man utd",
    "spurs",
    "sky blues"
  ],
  spoilerTerms: footballSpoilerTerms,
  safeTerms: footballSafeTerms,
  regexes: footballRegexes
};

const worldCup2026SpoilerTerms = [
  ...footballSpoilerTerms,
  "eliminated",
  "eliminate",
  "eliminates",
  "knocked out",
  "knock out",
  "qualified",
  "qualifies",
  "qualify",
  "advanced",
  "advances",
  "advance",
  "through",
  "through to",
  "go through",
  "goes through",
  "went through",
  "sent through",
  "crash out",
  "crashes out",
  "crashed out",
  "topped group",
  "top group",
  "tops group",
  "top their group",
  "tops their group",
  "topped their group",
  "win group",
  "wins group",
  "won group",
  "win their group",
  "wins their group",
  "won their group",
  "reached round of 16",
  "reaches round of 16",
  "reach round of 16",
  "reached quarter-final",
  "reaches quarter-final",
  "reach quarter-final",
  "reached quarter-finals",
  "reaches quarter-finals",
  "reach quarter-finals",
  "reached semi-final",
  "reaches semi-final",
  "reach semi-final",
  "reached semi-finals",
  "reaches semi-finals",
  "reach semi-finals",
  "reached final",
  "reaches final",
  "reach final",
  "penalty shootout",
  "penalty heartbreak",
  "spot-kick heartbreak",
  "shootout heartbreak",
  "heartbreak",
  "extra time",
  "var",
  "late winner",
  "stoppage-time winner",
  "injury-time winner"
];

// Preserve the original ID for existing settings and exported profiles.
export const worldCup2026RulePack: RulePack = {
  id: "world-cup-2026",
  label: "Football World Cup",
  group: "Football",
  description: "World Cup results and tournament progress, including the 2027 Women’s World Cup.",
  entities: [
    "world cup",
    "fifa world cup",
    "wwc",
    "fifawwc",
    "fifaworldcup"
  ],
  spoilerTerms: Array.from(new Set(worldCup2026SpoilerTerms)),
  safeTerms: footballSafeTerms,
  regexes: [
    ...footballRegexes,
    "\\btop(?:s|ped)?\\s+(?:their\\s+)?group\\s+[a-l]\\b",
    "\\b(?:win|wins|won)\\s+(?:their\\s+)?group\\s+[a-l]\\b",
    "\\b(?:through|advance(?:s|d)?|qualif(?:y|ies|ied))\\s+to\\s+(?:the\\s+)?(?:round of 32|last[-\\s]32|round of 16|quarter-finals?|semi-finals?|final)\\b",
    "\\breach(?:es|ed)?\\s+(?:the\\s+)?(?:round of 32|last[-\\s]32|round of 16|quarter-finals?|semi-finals?|final)\\b",
    "\\bpenalt(?:y|ies)\\s+(?:shootout\\s+)?heartbreak\\b",
    "\\bspot-kick\\s+heartbreak\\b"
  ]
};

export const championshipRulePack: RulePack = {
  id: "championship",
  label: "Championship",
  group: "Football",
  description: "EFL Championship clubs and results.",
  entities: [
    "championship",
    "efl championship",
    ...championshipClubs2026,
    "qpr",
    "west brom",
    "west ham",
    "wolves"
  ],
  spoilerTerms: footballSpoilerTerms,
  safeTerms: footballSafeTerms,
  regexes: footballRegexes
};

export const championsLeagueRulePack: RulePack = {
  id: "champions-league",
  label: "Champions League",
  group: "Football",
  description: "UEFA Champions League results and knockout stories.",
  entities: [
    "champions league",
    "uefa champions league",
    "ucl",
    ...championsLeagueClubs2026,
    "psg",
    "paris saint germain",
    "man city",
    "man utd",
    "bodo/glimt",
    "bodo glimt",
    "bodø glimt",
    "psv eindhoven",
    "slavia prague",
    "atleti",
    "bayern munchen",
    "man united"
  ],
  spoilerTerms: footballSpoilerTerms,
  safeTerms: footballSafeTerms,
  regexes: footballRegexes
};

export const englandFootballRulePack: RulePack = {
  id: "england-football",
  label: "England football",
  group: "Football",
  description: "England men's and women's national football results.",
  entities: [
    "england",
    "england football",
    "three lions",
    "lionesses",
    "euro 2028",
    "world cup qualifier",
    "nations league"
  ],
  spoilerTerms: footballSpoilerTerms,
  safeTerms: footballSafeTerms,
  regexes: footballRegexes
};
