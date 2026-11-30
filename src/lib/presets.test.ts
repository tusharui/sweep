import { describe, expect, it } from "vitest";
import type { Settings } from "../types";
import { applyPresetRules } from "./presets";

const settings: Settings = {
  largeFileMb: 100,
  oldFileDays: 30,
  reminderFrequency: "off",
  storageAlertMb: 0,
  desktopNotifications: false,
  excludedFolders: [],
  excludedExtensions: [],
  protectedPaths: [],
};

describe("applyPresetRules", () => {
  it("keeps settings unchanged when a preset has no rule overrides", () => {
    expect(applyPresetRules(settings, null)).toEqual(settings);
    expect(applyPresetRules(settings, {})).toEqual(settings);
  });

  it("applies only the provided overrides without mutating input", () => {
    const result = applyPresetRules(settings, { largeFileMb: 250 });

    expect(result.largeFileMb).toBe(250);
    expect(result.oldFileDays).toBe(30);
    expect(settings.largeFileMb).toBe(100);
  });

  it("clamps invalid thresholds to at least one", () => {
    const result = applyPresetRules(settings, { largeFileMb: 0, oldFileDays: -5 });

    expect(result.largeFileMb).toBe(1);
    expect(result.oldFileDays).toBe(1);
  });
});
