import { describe, expect, it } from "vitest";
import { scoreText } from "../src/rules/scoring";
import { f1RulePack } from "../src/rules/f1";
import {
  championshipRulePack,
  footballRulePack,
  premierLeagueRulePack,
  worldCup2026RulePack
} from "../src/rules/football";
import { motoGpRulePack } from "../src/rules/motorsport";
import { englandCricketRulePack } from "../src/rules/cricket";
import { wimbledonRulePack } from "../src/rules/tennis";
import { sixNationsRulePack } from "../src/rules/rugby";
import { nflRulePack } from "../src/rules/usSports";
import { realityTvRulePack } from "../src/rules/entertainment";

describe("scoreText", () => {
  it.each([
    "Why This Triple Jump Made Erika Saraceni Go Viral Resilient Glamour",
    "Mix – Electronic music DJ Snikks Game On Personalised mix for you"
  ])("does not match the reported unrelated YouTube recommendation: %s", headline => {
    for (const sensitivity of ["balanced", "lockdown"] as const) {
      const result = scoreText(headline, [f1RulePack], sensitivity);
      expect(result.shouldHide).toBe(false);
      expect(result.packIds).toEqual([]);
    }
  });

  it.each([
    "Best of WRC 2024 | Rally Crashes, Action and Raw Sound FIA World Rally Championship",
    "Women's 3000m Steeplechase | The Last Lap Changed Everything Sprint & Beyond",
    "FIA announces a penalty in the World Endurance Championship",
    "Cyclist wins the final sprint race",
    "Bagnaia wins dramatic MotoGP sprint after Marquez crash"
  ])("requires independent F1 context for FIA and sprint: %s", text => {
    for (const sensitivity of ["balanced", "lockdown"] as const) {
      expect(scoreText(text, [f1RulePack], sensitivity).packIds).toEqual([]);
    }
  });

  it.each([
    "FIA confirms a penalty for Norris",
    "FIA Formula 1 World Championship results",
    "FIA Formula1 results",
    "Piastri wins the sprint race",
    "Sprint results | British Grand Prix",
    "Sprint results FORMULA 1"
  ])("keeps F1 results protected with supporting context: %s", text => {
    expect(scoreText(text, [f1RulePack], "balanced").shouldHide).toBe(true);
  });

  it.each([
    "LIVE Sao Paulo Grand Prix: Norris leads after Antonelli spins off",
    "Norris takes the lead at the Monaco GP",
    "Piastri retakes the lead from Norris",
    "Verstappen loses the lead on lap 10",
    "Hamilton spun off at turn two",
    "Ferrari driver spins out of the Grand Prix",
    "Antonelli goes off track on lap 12",
    "Norris leading after the restart"
  ])("protects live F1 race developments in Balanced: %s", headline => {
    expect(scoreText(headline, [f1RulePack], "balanced").shouldHide).toBe(true);
  });

  it.each([
    "Election race: Williams leads in the polls",
    "GP leads a drive to improve patient care",
    "Mercedes spins off its industrial division",
    "Norris leads charity campaign",
    "Norris leads the way in F1 testing",
    "Sao Paulo Grand Prix preview: how to watch Norris and Antonelli",
    "Grid operator spins off energy business"
  ])("leaves unrelated news and previews visible in Balanced: %s", headline => {
    expect(scoreText(headline, [f1RulePack], "balanced").shouldHide).toBe(false);
  });

  it("flags a clear F1 winner headline", () => {
    const result = scoreText(
      "Norris wins chaotic Monaco GP after late safety car",
      [f1RulePack],
      "balanced"
    );

    expect(result.shouldHide).toBe(true);
  });

  it("does not hide a harmless highlights timing headline in balanced mode", () => {
    const result = scoreText(
      "What time are the Monaco GP highlights on Channel 4?",
      [f1RulePack],
      "balanced"
    );

    expect(result.shouldHide).toBe(false);
  });

  it("does hide a harmless F1 headline in lockdown mode", () => {
    const result = scoreText(
      "What time are the Monaco GP highlights on Channel 4?",
      [f1RulePack],
      "lockdown"
    );

    expect(result.shouldHide).toBe(true);
  });

  it.each([
    "Qualifying Highlights | 2026 Dutch Grand Prix",
    "Sprint Highlights | 2026 Dutch Grand Prix"
  ])("hides the reported YouTube F1 title in lockdown mode: %s", headline => {
    const result = scoreText(headline, [f1RulePack], "lockdown");

    expect(result.shouldHide).toBe(true);
    expect(result.packIds).toContain("f1");
  });

  it("flags DNF and position-style F1 result language", () => {
    const result = scoreText(
      "Hamilton P3 after Verstappen DNF in dramatic race",
      [f1RulePack],
      "balanced"
    );

    expect(result.shouldHide).toBe(true);
  });

  it("flags a MotoGP race winner headline", () => {
    const result = scoreText(
      "Bagnaia wins dramatic MotoGP sprint after Marquez crash",
      [motoGpRulePack],
      "balanced"
    );

    expect(result.shouldHide).toBe(true);
  });

  it("does not hide general news just because it says crash", () => {
    const result = scoreText(
      "Police chief says arrest footage was difficult to watch after crash investigation",
      [f1RulePack],
      "lockdown"
    );

    expect(result.shouldHide).toBe(false);
  });

  it("does not hide arbitrary videos just because they contain result-like numbers", () => {
    const result = scoreText(
      "Amazing restoration project part 2 - 1 hour special",
      [footballRulePack],
      "lockdown"
    );

    expect(result.shouldHide).toBe(false);
  });

  it("does not trigger on City alone in football context", () => {
    const result = scoreText(
      "City centre traffic changes confirmed by council",
      [premierLeagueRulePack],
      "lockdown"
    );

    expect(result.shouldHide).toBe(false);
  });

  it("does trigger on a full Championship club result", () => {
    const result = scoreText(
      "Lincoln City beat Portsmouth after late winner",
      [championshipRulePack],
      "balanced"
    );

    expect(result.shouldHide).toBe(true);
  });

  it("flags a Championship scoreline when a protected club is mentioned", () => {
    const result = scoreText(
      "West Brom 2-1 Coventry City: Baggies win thriller",
      [championshipRulePack],
      "balanced"
    );

    expect(result.shouldHide).toBe(true);
  });

  it("flags a World Cup 2026 tournament elimination headline", () => {
    const result = scoreText(
      "Scotland knocked out of the 2026 World Cup after penalty shootout",
      [worldCup2026RulePack],
      "balanced"
    );

    expect(result.shouldHide).toBe(true);
    expect(result.packIds).toContain("world-cup-2026");
    expect(result.reasons[0]).toBe("Matched World Cup tournament progress wording");
  });

  it("flags World Cup 2026 headlines with accented team names", () => {
    const result = scoreText(
      "Curaçao eliminated from World Cup group stage after late VAR call",
      [worldCup2026RulePack],
      "balanced"
    );

    expect(result.shouldHide).toBe(true);
  });

  it("flags World Cup 2026 tournament state changes", () => {
    const headlines = [
      "England through after dramatic World Cup stoppage-time winner",
      "Scotland eliminated from World Cup after draw",
      "World Cup: Brazil top Group C with win over Morocco",
      "World Cup: Argentina reach quarter-finals after extra time",
      "World Cup: Penalty heartbreak for Ghana as Panama advance"
    ];

    for (const headline of headlines) {
      const result = scoreText(headline, [worldCup2026RulePack], "balanced");

      expect(result.shouldHide, headline).toBe(true);
    }
  });

  it("does not hide a football preview in balanced mode", () => {
    const result = scoreText(
      "Lincoln City preview: team news before Portsmouth fixture",
      [championshipRulePack],
      "balanced"
    );

    expect(result.shouldHide).toBe(false);
  });

  it("does hide a football preview in lockdown mode", () => {
    const result = scoreText(
      "Lincoln City preview: team news before Portsmouth fixture",
      [championshipRulePack],
      "lockdown"
    );

    expect(result.shouldHide).toBe(true);
  });

  it("flags a Wimbledon result headline", () => {
    const result = scoreText(
      "Raducanu knocked out of Wimbledon in straight sets",
      [wimbledonRulePack],
      "balanced"
    );

    expect(result.shouldHide).toBe(true);
  });

  it("flags an England cricket result headline", () => {
    const result = scoreText(
      "England beat Australia by 42 runs after Root century",
      [englandCricketRulePack],
      "balanced"
    );

    expect(result.shouldHide).toBe(true);
  });

  it("flags a Six Nations result headline", () => {
    const result = scoreText(
      "England rugby defeated by Ireland in Six Nations thriller",
      [sixNationsRulePack],
      "balanced"
    );

    expect(result.shouldHide).toBe(true);
  });

  it("flags an NFL result headline", () => {
    const result = scoreText(
      "Chiefs beat Eagles in overtime to win Super Bowl",
      [nflRulePack],
      "balanced"
    );

    expect(result.shouldHide).toBe(true);
  });

  it("flags Reality TV elimination and reveal spoilers", () => {
    const headlines = [
      "The Traitors finalist revealed after dramatic round table",
      "Love Island couple dumped after recoupling",
      "Strictly star voted out after dance-off",
      "Bake Off contestant crowned winner in emotional final",
      "Big Brother favourite booted after shock exit",
      "I'm a Celebrity contestant out of the competition",
      "The Apprentice candidate loses place after boardroom backlash"
    ];

    for (const headline of headlines) {
      const result = scoreText(headline, [realityTvRulePack], "balanced");

      expect(result.shouldHide, headline).toBe(true);
      expect(result.packIds).toContain("reality-tv");
      expect(result.reasons[0], headline).toBe("Matched Reality TV spoiler wording");
    }
  });

  it("does not hide Reality TV safe context in balanced mode", () => {
    const headlines = [
      "The Apprentice 2026 line-up confirmed",
      "What time is The Traitors on tonight?",
      "Where to watch Love Island streaming episodes",
      "Big Brother start date and channel confirmed"
    ];

    for (const headline of headlines) {
      const result = scoreText(headline, [realityTvRulePack], "balanced");

      expect(result.shouldHide, headline).toBe(false);
    }
  });

  it("does hide Reality TV safe context in lockdown mode", () => {
    const result = scoreText(
      "What time is The Traitors on tonight?",
      [realityTvRulePack],
      "lockdown"
    );

    expect(result.shouldHide).toBe(true);
  });
});
