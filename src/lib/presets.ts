import type { PresetRules, Settings } from "../types";

export function applyPresetRules(settings: Settings, rules: PresetRules | null): Settings {
  if (!rules) return settings;

  return {
    ...settings,
    largeFileMb:
      rules.largeFileMb === undefined || rules.largeFileMb === null
        ? settings.largeFileMb
        : Math.max(1, rules.largeFileMb),
    oldFileDays:
      rules.oldFileDays === undefined || rules.oldFileDays === null
        ? settings.oldFileDays
        : Math.max(1, rules.oldFileDays),
  };
}
