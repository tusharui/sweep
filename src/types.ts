export type Category =
  | "large"
  | "old"
  | "installer"
  | "duplicate"
  | "video"
  | "screenshot"
  | "archive";

export type CategoryFilter = "all" | Category;

export type ViewKey = "clean" | "duplicates" | "history" | "settings";

export type ReminderFrequency = "off" | "weekly" | "monthly";

export type SettingsSection = "rules" | "reminders" | "exclusions" | "protected";

export interface ScannedFile {
  path: string;
  name: string;
  location: string;
  size: number;
  modifiedAt: number;
  fileType: string;
  categories: Category[];
}

export interface DuplicateGroup {
  hash: string;
  size: number;
  recoverableBytes: number;
  recommendedPath: string;
  files: ScannedFile[];
}

export interface ScanResult {
  files: ScannedFile[];
  duplicateGroups: DuplicateGroup[];
  duplicateBytes: number;
  scannedFiles: number;
  scannedBytes: number;
  skipped: number;
  cancelled: boolean;
}

export interface ScanProgress {
  scannedFiles: number;
  scannedBytes: number;
  candidates: number;
  skipped: number;
  currentFolder: string;
}

export interface TrashFailure {
  path: string;
  error: string;
}

export interface CleanupResult {
  moved: number;
  failed: TrashFailure[];
  freedBytes: number;
}

export interface PresetRules {
  largeFileMb?: number | null;
  oldFileDays?: number | null;
}

export interface SavedPreset {
  id: string;
  name: string;
  folders: string[];
  largeFileMb: number;
  oldFileDays: number;
}

export interface ScanPreset {
  id: string;
  name: string;
  description: string;
  folders: string[];
  rules: PresetRules | null;
  builtin?: boolean;
}

export interface Settings {
  largeFileMb: number;
  oldFileDays: number;
  reminderFrequency: ReminderFrequency;
  storageAlertMb: number;
  desktopNotifications: boolean;
  excludedFolders: string[];
  excludedExtensions: string[];
  protectedPaths: string[];
}

export interface HistoryEntry {
  id: string;
  timestamp: number;
  kind: "scan" | "cleanup";
  files: number;
  failed: number;
  freedBytes: number;
}

export interface LastScan {
  timestamp: number;
  folders: string[];
  result: ScanResult;
}

export interface AppState {
  settings: Settings;
  history: HistoryEntry[];
  onboardingDone: boolean;
  presets: SavedPreset[];
  lastScan: LastScan | null;
}

export interface StorageAlert {
  folder: string;
  bytes: number;
  thresholdBytes: number;
}

export interface Diagnostics {
  appName: string;
  appVersion: string;
  os: string;
  arch: string;
}

export type SortKey = "size" | "modified" | "name";

export const CATEGORY_LABELS: Record<Category, string> = {
  large: "Large file",
  old: "Old download",
  installer: "Installer",
  duplicate: "Duplicate",
  video: "Large video",
  screenshot: "Old screenshot",
  archive: "Unused archive",
};

export const FILTER_LABELS: Record<CategoryFilter, string> = {
  all: "All",
  large: "Large files",
  old: "Old downloads",
  installer: "Installers",
  duplicate: "Duplicates",
  video: "Large videos",
  screenshot: "Old screenshots",
  archive: "Unused archives",
};

export const CATEGORY_EXPLANATIONS: Record<Category, string> = {
  large: "At or above the size threshold.",
  old: "In Downloads and older than the age rule.",
  installer: "Leftover installer files.",
  duplicate: "Another file has the exact same content.",
  video: "A large video at or above the size threshold.",
  screenshot: "A screenshot older than the age rule.",
  archive: "An archive older than the age rule.",
};
