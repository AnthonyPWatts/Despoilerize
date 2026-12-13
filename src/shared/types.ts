export type Sensitivity = "gentle" | "balanced" | "lockdown";

export type ProtectionScheduleMode = "weekend" | "daily" | "custom" | "always" | "paused";

export type ProtectionSchedule = {
  mode: ProtectionScheduleMode;
  days: number[];
  startTime: string;
  endTime: string;
};

export type ProtectionOverride = {
  state: "on" | "off";
  untilUtc?: string;
  reason?: "caught-up";
};

export type CatchUpMode = {
  enabled: boolean;
  expiresAtUtc?: string;
  override?: ProtectionOverride;
  schedule?: ProtectionSchedule;
  sensitivity: Sensitivity;
};

export type Settings = {
  catchUpMode: CatchUpMode;
  enabledPacks: string[];
  // Local calendar dates (YYYY-MM-DD). Protection follows the schedule again at midnight.
  pausedUntil?: Record<string, string>;
  customTerms: string[];
  trustedSites: string[];
};

export type RulePack = {
  id: string;
  label: string;
  group: string;
  description?: string;
  entities: string[];
  // Optional topic patterns for names that need nearby programme context.
  entityRegexes?: string[];
  spoilerTerms: string[];
  safeTerms: string[];
  regexes: string[];
};

export type RulePackGroup = {
  id: string;
  label: string;
  packs: RulePack[];
};

export type RiskResult = {
  shouldHide: boolean;
  score: number;
  packIds: string[];
  reasons: string[];
  sensitivity: Sensitivity;
};
