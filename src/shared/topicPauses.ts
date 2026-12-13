import type { Settings } from "./types";

export function localDateKey(date: Date): string {
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
}

export function topicResumeDate(settings: Settings, id: string, now = new Date()): Date | null {
  const value = settings.pausedUntil?.[id];
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;

  // Date-only strings parse as UTC. Include a time to use the browser's local zone.
  const date = new Date(value + "T00:00:00");
  return date > now && localDateKey(date) === value ? date : null;
}

export function activeTopicIds(settings: Settings, now = new Date()): string[] {
  return settings.enabledPacks.filter(id => !topicResumeDate(settings, id, now));
}

export function clearExpiredTopicPauses(settings: Settings, now = new Date()): void {
  if (!settings.pausedUntil) return;
  for (const id of Object.keys(settings.pausedUntil)) {
    if (!settings.enabledPacks.includes(id) || !topicResumeDate(settings, id, now)) {
      delete settings.pausedUntil[id];
    }
  }
  if (!Object.keys(settings.pausedUntil).length) delete settings.pausedUntil;
}
