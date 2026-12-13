import type { RulePack } from "../shared/types";
import { motoGpRiders2027, motoGpTeams2027, motorsportRegexes, motorsportSafeTerms, motorsportSpoilerTerms } from "./vocab/motorsport";

export const motoGpRulePack: RulePack = {
  id: "motogp",
  label: "MotoGP",
  group: "Motorsport",
  description: "MotoGP races, riders, teams, and championship results.",
  entities: [
    "motogp",
    "moto gp",
    "motorcycle grand prix",
    ...motoGpRiders2027,
    ...motoGpTeams2027,
    "bagnaia",
    "quartararo",
    "acosta",
    "bastianini",
    "zarco",
    "razgatlioglu",
    "razgatlıoğlu",
    "moreira",
    "di giannantonio",
    "aldeguer",
    "bezzecchi",
    "ogura",
    "bulega",
    "holgado",
    "guevara",
    "agius"
  ],
  spoilerTerms: motorsportSpoilerTerms,
  safeTerms: motorsportSafeTerms,
  regexes: motorsportRegexes
};
