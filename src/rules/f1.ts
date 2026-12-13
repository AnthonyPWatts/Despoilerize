import type { RulePack } from "../shared/types";
import { f1Drivers2027, f1Teams2027, motorsportRegexes, motorsportSafeTerms, motorsportSpoilerTerms } from "./vocab/motorsport";

// "Race", "GP" and team names alone are too broad for live incident wording.
const driver = "\\b(?:" + [...f1Drivers2027, "camara", "alonso"].join("|") + ")\\b";
const raceContext = "\\b(?:f1|formula (?:1|one)|grand prix|lap \\d+|safety car)\\b";
const incident = "(?:(?:spin(?:s|ning)?|spun) (?:off|out)|(?:goes|went|runs?|ran) off[- ]track)";
const leadChange = "(?:(?:re)?takes?|(?:re)?took|loses?|lost|regains?) (?:the )?(?:race )?lead";
const raceEvent = "\\b(?:" + incident + "|" + leadChange + ")\\b";

export const f1RulePack: RulePack = {
  id: "f1",
  label: "Formula 1",
  group: "Motorsport",
  description: "Formula 1 races, qualifying, sprints, drivers, and teams.",
  // FIA covers several series and sprints span many sports. Require another F1 term on the card.
  entities: [
    "f1",
    "formula 1",
    "formula1",
    "formula one",
    "grand prix",
    "gp",
    "qualifying",
    "paddock",
    "grid",
    ...f1Drivers2027,
    ...f1Teams2027
  ],
  entityRegexes: [
    "(?<!david )\\b(?:alonso|camara)\\b(?= (?:wins?|takes?|leads?|spins?|spun|crashes|lost|loses|retakes?)\\b)",
    "\\bcamara\\b.{0,50}\\b(?:pole|podium|haas|grand prix)\\b"
  ],
  spoilerTerms: motorsportSpoilerTerms,
  safeTerms: motorsportSafeTerms,
  regexes: [
    ...motorsportRegexes,
    driver + " (?:has )?" + raceEvent,
    raceContext + "[^.!?]{0,90}" + raceEvent,
    raceEvent + "[^.!?]{0,90}" + raceContext,
    driver + " (?:leads?|leading) (?:after|on lap|from|ahead of|at (?:the )?restart|the race|by \\d+)\\b",
    "\\bgrand prix\\b[^.!?]{0,60}" + driver + " leads\\b"
  ]
};
