import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { open } from "@tauri-apps/plugin-dialog";
import { revealItemInDir } from "@tauri-apps/plugin-opener";
import { check as checkForUpdate, Update } from "@tauri-apps/plugin-updater";
import { CategoryTabs } from "./components/CategoryTabs";
import { ConfirmDialog } from "./components/ConfirmDialog";
import { DuplicateGroups } from "./components/DuplicateGroups";
import { FolderSelection } from "./components/FolderSelection";
import { HistoryView } from "./components/HistoryView";
import { InfoDialog } from "./components/InfoDialog";
import {
  AlertIcon,
  CheckIcon,
  CloseIcon,
  CopyIcon,
  SearchIcon,
  ShieldIcon,
  SpinnerIcon,
  TrashIcon,
} from "./components/icons";
import { Onboarding } from "./components/Onboarding";
import { PresetBar } from "./components/PresetBar";
import { QuickActions } from "./components/QuickActions";
import { ReminderBanner } from "./components/ReminderBanner";
import { ScanPanel } from "./components/ScanPanel";
import { FileTable } from "./components/FileTable";
import { SettingsView } from "./components/SettingsView";
import { SummaryCard } from "./components/SummaryCard";
import { ViewTabs } from "./components/ViewTabs";
import { ThemeToggle, type Theme } from "./components/ThemeToggle";
import { defaultDuplicateSelection, keptPathsFrom } from "./lib/duplicates";
import { formatBytes, formatCount, formatDateTime } from "./lib/format";
import { applyPresetRules } from "./lib/presets";
import { isReminderDue } from "./lib/reminders";
import type {
  AppState,
  CategoryFilter,
  CleanupResult,
  Diagnostics,
  DuplicateGroup,
  PresetRules,
  ScanPreset,
  ScanProgress,
  ScanResult,
  ScannedFile,
  SavedPreset,
  Settings,
  SettingsSection,
  SortKey,
  StorageAlert,
  ViewKey,
} from "./types";

type ScanState = "idle" | "scanning" | "ready" | "error";
type CleanupSource = "clean" | "duplicates";

interface RunScanOptions {
  folders?: string[];
  rules?: PresetRules | null;
  preserveCleanupResult?: boolean;
}

const defaultSettings: Settings = {
  largeFileMb: 100,
  oldFileDays: 30,
  reminderFrequency: "off",
  storageAlertMb: 0,
  desktopNotifications: false,
  excludedFolders: [],
  excludedExtensions: [],
  protectedPaths: [],
};

const emptyProgress: ScanProgress = {
  scannedFiles: 0,
  scannedBytes: 0,
  candidates: 0,
  skipped: 0,
  currentFolder: "",
};

function toMessage(error: unknown): string {
  if (typeof error === "string") return error;
  if (error instanceof Error) return error.message;
  try {
    return JSON.stringify(error);
  } catch {
    return "Something went wrong.";
  }
}

function readStoredTheme(): Theme | null {
  try {
    const stored = localStorage.getItem("sweep-theme");
    return stored === "light" || stored === "dark" ? stored : null;
  } catch {
    return null;
  }
}

function getInitialTheme(): Theme {
  return readStoredTheme() ?? (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
}

function Placeholder({
  icon,
  title,
  description,
  action,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex h-full min-h-[280px] flex-col items-center justify-center gap-3 px-6 text-center">
      <div className="rounded-2xl border-2 border-[var(--line)] p-4 text-[var(--ink)]">{icon}</div>
      <p className="text-title text-[var(--ink)]">{title}</p>
      <p className="max-w-sm text-body text-[var(--ink)]">{description}</p>
      {action}
    </div>
  );
}

function App() {
  const [view, setView] = useState<ViewKey>("clean");
  const [theme, setTheme] = useState<Theme>(getInitialTheme);
  const [folders, setFolders] = useState<string[]>([]);
  const [defaultFolders, setDefaultFolders] = useState<string[]>([]);
  const [appState, setAppState] = useState<AppState | null>(null);
  const [scanState, setScanState] = useState<ScanState>("idle");
  const [progress, setProgress] = useState<ScanProgress>(emptyProgress);
  const [files, setFiles] = useState<ScannedFile[]>([]);
  const [duplicateGroups, setDuplicateGroups] = useState<DuplicateGroup[]>([]);
  const [summary, setSummary] = useState<ScanResult | null>(null);
  const [activeCategory, setActiveCategory] = useState<CategoryFilter>("all");
  const [sortBy, setSortBy] = useState<SortKey>("size");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [duplicateSelected, setDuplicateSelected] = useState<Set<string>>(new Set());
  const [keptByGroup, setKeptByGroup] = useState<Record<string, string>>({});
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [cleanupSource, setCleanupSource] = useState<CleanupSource>("clean");
  const [cleaning, setCleaning] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);
  const [onboardingOpen, setOnboardingOpen] = useState(false);
  const [settingsFocus, setSettingsFocus] = useState<SettingsSection | null>(null);
  const [storageAlert, setStorageAlert] = useState<StorageAlert | null>(null);
  const [dismissedReminders, setDismissedReminders] = useState<Set<string>>(new Set());
  const [restoredFromLastScan, setRestoredFromLastScan] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [cleanupResult, setCleanupResult] = useState<CleanupResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [infoOpen, setInfoOpen] = useState(false);
  const [diagnostics, setDiagnostics] = useState<Diagnostics | null>(null);
  const [updating, setUpdating] = useState(false);
  const [updateMessage, setUpdateMessage] = useState<string | null>(null);
  const [availableVersion, setAvailableVersion] = useState<string | null>(null);
  const updateRef = useRef<Update | null>(null);
  const notifiedRef = useRef<Set<string>>(new Set());
  const scanningRef = useRef(false);
  const themeFollowsSystemRef = useRef(readStoredTheme() === null);
  const themeInitializedRef = useRef(false);

  const settings = appState?.settings ?? defaultSettings;
  const history = appState?.history ?? [];
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    if (themeInitializedRef.current && !themeFollowsSystemRef.current) {
      try {
        localStorage.setItem("sweep-theme", theme);
      } catch {
        return;
      }
    }
    themeInitializedRef.current = true;
  }, [theme]);

  useEffect(() => {
    if (!themeFollowsSystemRef.current) return;

    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = (event: MediaQueryListEvent) => {
      setTheme(event.matches ? "dark" : "light");
    };
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);

  async function refreshState() {
    const state = await invoke<AppState>("get_app_state");
    setAppState(state);
  }

  async function checkStorage(threshold = settingsRef.current.storageAlertMb) {
    if (!threshold) {
      setStorageAlert(null);
      return;
    }

    try {
      const alert = await invoke<StorageAlert | null>("storage_alert", {
        thresholdMb: threshold,
      });
      setStorageAlert(alert);
    } catch {
      setStorageAlert(null);
    }
  }

  useEffect(() => {
    let active = true;

    Promise.all([
      invoke<string[]>("default_folders"),
      invoke<AppState>("get_app_state"),
      invoke<Diagnostics>("get_diagnostics"),
    ])
      .then(([defaults, state, info]) => {
        if (!active) return;

        setAppState(state);
        setDiagnostics(info);
        setDefaultFolders(defaults);
        const restored = state.lastScan;
        setFolders(restored?.folders?.length ? restored.folders : defaults);

        if (restored) {
          const result = restored.result;
          setFiles(result.files);
          setDuplicateGroups(result.duplicateGroups);
          setSummary(result);
          setDuplicateSelected(defaultDuplicateSelection(result.duplicateGroups));
          setKeptByGroup(keptPathsFrom(result.duplicateGroups));
          setScanState("ready");
          setRestoredFromLastScan(true);
        }

        if (!state.onboardingDone) setOnboardingOpen(true);
      })
      .catch((reason: unknown) => {
        if (active) setError(toMessage(reason));
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    void checkStorage(settings.storageAlertMb);
  }, [settings.storageAlertMb]);

  useEffect(() => {
    let active = true;
    let unlisten: (() => void) | undefined;

    listen<ScanProgress>("scan-progress", (event) => {
      if (active) setProgress(event.payload);
    })
      .then((fn) => {
        if (active) unlisten = fn;
        else fn();
      })
      .catch(() => undefined);

    return () => {
      active = false;
      unlisten?.();
    };
  }, []);

  const counts = useMemo<Record<CategoryFilter, number>>(
    () => ({
      all: files.length,
      large: files.filter((file) => file.categories.includes("large")).length,
      old: files.filter((file) => file.categories.includes("old")).length,
      installer: files.filter((file) => file.categories.includes("installer")).length,
      duplicate: files.filter((file) => file.categories.includes("duplicate")).length,
      video: files.filter((file) => file.categories.includes("video")).length,
      screenshot: files.filter((file) => file.categories.includes("screenshot")).length,
      archive: files.filter((file) => file.categories.includes("archive")).length,
    }),
    [files],
  );

  const candidateBytes = useMemo(
    () => files.reduce((total, file) => total + file.size, 0),
    [files],
  );

  const duplicateBytes = summary?.duplicateBytes ?? 0;
  const totalFreed = useMemo(
    () => history.reduce((total, entry) => total + entry.freedBytes, 0),
    [history],
  );

  const lastScanAt = appState?.lastScan?.timestamp ?? 0;

  const reminderDue = useMemo(
    () => isReminderDue(settings.reminderFrequency, lastScanAt),
    [settings.reminderFrequency, lastScanAt],
  );

  useEffect(() => {
    if (!settings.desktopNotifications || !appState) return;

    async function notifyOnce(key: string, title: string, body: string) {
      if (notifiedRef.current.has(key) || dismissedReminders.has(key)) return;
      notifiedRef.current.add(key);

      try {
        await invoke("notify_review", { title, body });
      } catch {
        return;
      }
    }

    if (reminderDue && !dismissedReminders.has("scan")) {
      void notifyOnce(
        "scan",
        "Sweep review reminder",
        "Open Sweep to review cleanup candidates. Nothing is deleted automatically.",
      );
    }

    if (storageAlert) {
      const key = `storage:${storageAlert.folder}`;
      void notifyOnce(
        key,
        `${storageAlert.folder} is growing`,
        "Open Sweep to review what can be moved to the Recycle Bin.",
      );
    }
  }, [
    appState,
    dismissedReminders,
    lastScanAt,
    reminderDue,
    settings.desktopNotifications,
    storageAlert,
  ]);

  const commonFolders = defaultFolders.length > 0 ? defaultFolders : folders;

  const builtinPresets = useMemo<ScanPreset[]>(() => {
    const largeRules: PresetRules = { largeFileMb: 250 };
    const largeThreshold = applyPresetRules(settings, largeRules).largeFileMb;

    return [
      {
        id: "quick",
        name: "Quick Cleanup",
        description: "Downloads + Desktop",
        folders: commonFolders,
        rules: {
          largeFileMb: settings.largeFileMb,
          oldFileDays: settings.oldFileDays,
        },
        builtin: true,
      },
      {
        id: "large",
        name: "Large Files",
        description: `${largeThreshold} MB or more in Downloads + Desktop`,
        folders: commonFolders,
        rules: largeRules,
        builtin: true,
      },
      {
        id: "custom",
        name: "Custom Scan",
        description: "Current folders and rules",
        folders,
        rules: null,
        builtin: true,
      },
    ];
  }, [commonFolders, folders, settings]);

  const savedPresets = useMemo<ScanPreset[]>(
    () =>
      (appState?.presets ?? []).map((preset) => ({
        id: preset.id,
        name: preset.name,
        description: `${preset.folders.length} folders · ${preset.largeFileMb} MB+ · ${preset.oldFileDays} days`,
        folders: preset.folders,
        rules: {
          largeFileMb: preset.largeFileMb,
          oldFileDays: preset.oldFileDays,
        },
      })),
    [appState],
  );

  const presets = [...builtinPresets, ...savedPresets];

  const selectedFiles = useMemo(
    () => files.filter((file) => selected.has(file.path)),
    [files, selected],
  );

  const selectedBytes = useMemo(
    () => selectedFiles.reduce((total, file) => total + file.size, 0),
    [selectedFiles],
  );

  const duplicateFiles = useMemo(
    () =>
      duplicateGroups
        .flatMap((group) => group.files)
        .filter((file) => duplicateSelected.has(file.path)),
    [duplicateGroups, duplicateSelected],
  );

  const cleanupFiles = cleanupSource === "duplicates" ? duplicateFiles : selectedFiles;

  const visibleFiles = useMemo(() => {
    const filtered = files.filter(
      (file) => activeCategory === "all" || file.categories.includes(activeCategory),
    );

    return [...filtered].sort((a, b) => {
      if (sortBy === "size") return b.size - a.size;
      if (sortBy === "modified") return b.modifiedAt - a.modifiedAt;
      return a.name.localeCompare(b.name);
    });
  }, [files, activeCategory, sortBy]);

  function dismissReminder(key: string) {
    setDismissedReminders((current) => new Set(current).add(key));
  }

  function clearResults() {
    setRestoredFromLastScan(false);
    setFiles([]);
    setDuplicateGroups([]);
    setSummary(null);
    setSelected(new Set());
    setDuplicateSelected(new Set());
    setKeptByGroup({});
    setActiveCategory("all");
    setScanState("idle");
    setCleanupResult(null);
    setNotice(null);
    setProgress(emptyProgress);
  }

  async function loadDefaults() {
    try {
      const defaults = await invoke<string[]>("default_folders");
      setFolders(defaults);
      clearResults();
      setError(null);
    } catch (reason) {
      setError(toMessage(reason));
    }
  }

  async function addFolder() {
    try {
      const selection = await open({
        directory: true,
        multiple: true,
        title: "Choose folders to scan",
      });

      if (!selection) return;

      const picked = Array.isArray(selection) ? selection : [selection];
      setFolders((current) => Array.from(new Set([...current, ...picked])));
      clearResults();
      setError(null);
    } catch (reason) {
      setError(toMessage(reason));
    }
  }

  function removeFolder(folder: string) {
    setFolders((current) => current.filter((item) => item !== folder));
    clearResults();
  }

  async function runScan(options: RunScanOptions = {}) {
    if (scanningRef.current) return;

    const targetFolders = options.folders ?? folders;
    if (targetFolders.length === 0) {
      setError("Add at least one folder before scanning.");
      return;
    }

    scanningRef.current = true;
    setRestoredFromLastScan(false);
    setScanState("scanning");
    setError(null);
    setNotice(null);
    setFiles([]);
    setDuplicateGroups([]);
    setSummary(null);
    setSelected(new Set());
    setDuplicateSelected(new Set());
    setKeptByGroup({});
    setActiveCategory("all");
    setProgress(emptyProgress);
    if (!options.preserveCleanupResult) setCleanupResult(null);

    try {
      const result = await invoke<ScanResult>("scan_folders", {
        folders: targetFolders,
        rules: options.rules ?? null,
      });

      setFiles(result.files);
      setDuplicateGroups(result.duplicateGroups);
      setSummary(result);
      setDuplicateSelected(defaultDuplicateSelection(result.duplicateGroups));
      setKeptByGroup(keptPathsFrom(result.duplicateGroups));
      setScanState("ready");
      if (result.cancelled) {
        setNotice("Scan cancelled. Partial results are shown below.");
      }

      await refreshState();
      await checkStorage();
    } catch (reason) {
      setError(toMessage(reason));
      setScanState("error");
    } finally {
      scanningRef.current = false;
    }
  }

  async function cancelScan() {
    try {
      await invoke("cancel_scan");
    } catch (reason) {
      setError(toMessage(reason));
    }
  }

  function runPreset(preset: ScanPreset) {
    setFolders(preset.folders);
    setView("clean");
    void runScan({ folders: preset.folders, rules: preset.rules });
  }

  async function savePreset(name: string) {
    const preset: SavedPreset = {
      id: `preset-${Date.now()}`,
      name,
      folders,
      largeFileMb: settings.largeFileMb,
      oldFileDays: settings.oldFileDays,
    };

    try {
      setAppState(await invoke<AppState>("save_preset", { preset }));
    } catch (reason) {
      setError(toMessage(reason));
    }
  }

  async function deletePreset(id: string) {
    try {
      setAppState(await invoke<AppState>("delete_preset", { id }));
    } catch (reason) {
      setError(toMessage(reason));
    }
  }

  async function finishOnboarding() {
    try {
      setAppState(await invoke<AppState>("complete_onboarding"));
      setOnboardingOpen(false);
    } catch (reason) {
      setError(toMessage(reason));
    }
  }

  function openSettings(section: SettingsSection) {
    setSettingsFocus(section);
    setView("settings");
  }

  async function revealFile(path: string) {
    try {
      await revealItemInDir(path);
    } catch (reason) {
      setError(`Could not show file in Explorer: ${toMessage(reason)}`);
    }
  }

  function toggleFile(path: string) {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });
  }

  function toggleAllVisible(checked: boolean) {
    setSelected((current) => {
      const next = new Set(current);
      visibleFiles.forEach((file) => {
        if (checked) next.add(file.path);
        else next.delete(file.path);
      });
      return next;
    });
  }

  function toggleDuplicate(path: string) {
    setDuplicateSelected((current) => {
      const next = new Set(current);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });
  }

  function keepDuplicate(group: DuplicateGroup, path: string) {
    setKeptByGroup((current) => ({ ...current, [group.hash]: path }));
    setDuplicateSelected((current) => {
      const next = new Set(current);
      group.files.forEach((file) => {
        if (file.path === path) next.delete(file.path);
        else next.add(file.path);
      });
      return next;
    });
  }

  function requestCleanup(source: CleanupSource) {
    const hasFiles =
      source === "duplicates" ? duplicateFiles.length > 0 : selectedFiles.length > 0;
    if (!hasFiles) return;

    setCleanupSource(source);
    setConfirmOpen(true);
  }

  async function cleanupSelected() {
    const paths = cleanupFiles.map((file) => file.path);
    if (paths.length === 0) return;

    setCleaning(true);
    setError(null);

    try {
      const result = await invoke<CleanupResult>("move_to_trash", { paths });
      setCleanupResult(result);
      setConfirmOpen(false);

      if (cleanupSource === "duplicates") setDuplicateSelected(new Set());
      else setSelected(new Set());

      await runScan({ preserveCleanupResult: true });
      await refreshState();
    } catch (reason) {
      setError(toMessage(reason));
      setConfirmOpen(false);
    } finally {
      setCleaning(false);
    }
  }

  async function saveSettings(next: Settings) {
    setSavingSettings(true);
    setError(null);

    try {
      const state = await invoke<AppState>("update_settings", { settings: next });
      setAppState(state);
      settingsRef.current = state.settings;
      await checkStorage(next.storageAlertMb);

      if (folders.length > 0) await runScan();
      else clearResults();
    } catch (reason) {
      setError(toMessage(reason));
    } finally {
      setSavingSettings(false);
    }
  }

  async function clearHistory() {
    try {
      const state = await invoke<AppState>("clear_history");
      setAppState(state);
    } catch (reason) {
      setError(toMessage(reason));
    }
  }

  async function checkUpdates() {
    setUpdating(true);
    setUpdateMessage(null);

    try {
      const previous = updateRef.current;
      updateRef.current = null;
      if (previous) await previous.close().catch(() => undefined);

      const update = await checkForUpdate();
      updateRef.current = update;

      if (!update) {
        setAvailableVersion(null);
        setUpdateMessage("You're up to date.");
        return;
      }

      setAvailableVersion(update.version);
      setUpdateMessage(
        update.body
          ? `Version ${update.version} is available. ${update.body}`
          : `Version ${update.version} is available. Review the release notes before installing.`,
      );
    } catch (reason) {
      setAvailableVersion(null);
      setUpdateMessage(`Update check failed: ${toMessage(reason)}`);
    } finally {
      setUpdating(false);
    }
  }

  async function installUpdate() {
    const update = updateRef.current;
    if (!update) return;

    setUpdating(true);
    setUpdateMessage("Downloading and installing the update...");

    try {
      await update.downloadAndInstall();
      setAvailableVersion(null);
      setUpdateMessage("Update installed. Reopen Sweep if it does not restart automatically.");
    } catch (reason) {
      setUpdateMessage(`Update install failed: ${toMessage(reason)}`);
    } finally {
      setUpdating(false);
    }
  }

  return (
    <div className="min-h-screen bg-[var(--surface)] text-[var(--ink)]">
      <div className="mx-auto flex min-h-screen max-w-[1440px] flex-col gap-5 px-5 py-6 lg:px-8">
        <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border-2 border-[var(--line)] bg-[var(--surface)] px-4 py-3">
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5" aria-hidden="true">
              <span className="h-3 w-3 rounded-full border-2 border-[var(--line)]" />
              <span className="h-3 w-3 rounded-full border-2 border-[var(--line)]" />
              <span className="h-3 w-3 rounded-full bg-[var(--inverse)]" />
            </div>
            <div className="h-7 w-px bg-[var(--inverse)]" />
            <div className="grid h-9 w-9 place-items-center rounded-xl border-2 border-[var(--line)] bg-[var(--inverse)] text-[var(--inverse-ink)]">
              <ShieldIcon className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-headline font-normal tracking-tight text-[var(--ink)]">Sweep</h1>
              <p className="text-small text-[var(--ink)]">
                Find the biggest space-wasters and clean them up safely.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <ThemeToggle
              theme={theme}
              onToggle={() => {
                themeFollowsSystemRef.current = false;
                setTheme((current) => (current === "dark" ? "light" : "dark"));
              }}
            />
            <button
              type="button"
              onClick={() => setInfoOpen(true)}
              className="inline-flex items-center gap-2 rounded-full border-2 border-[var(--line)] px-3 py-1.5 text-small font-normal text-[var(--ink)] hover:bg-[var(--inverse)] hover:text-[var(--inverse-ink)]"
            >
              <ShieldIcon className="h-4 w-4" />
              Help / About
            </button>
            <div className="inline-flex items-center gap-2 rounded-full border-2 border-[var(--line)] px-3 py-1.5 text-small font-normal text-[var(--ink)]">
              <ShieldIcon className="h-4 w-4" />
              Recycle Bin only — no permanent delete
            </div>
          </div>
        </header>

        {error && (
          <div
            role="alert"
            aria-live="assertive"
            className="flex items-start gap-3 rounded-xl border-2 border-[var(--line)] px-4 py-3 text-body font-normal text-[var(--ink)]"
          >
            <AlertIcon className="mt-0.5 h-5 w-5 shrink-0" />
            <span className="flex-1">{error}</span>
            <button
              type="button"
              onClick={() => setError(null)}
              aria-label="Dismiss error"
              className="rounded-lg border-2 border-[var(--line)] p-1 hover:bg-[var(--inverse)] hover:text-[var(--inverse-ink)]"
            >
              <CloseIcon className="h-4 w-4" />
            </button>
          </div>
        )}

        {notice && (
          <div
            role="status"
            aria-live="polite"
            className="flex items-start gap-3 rounded-xl border-2 border-dashed border-[var(--line)] px-4 py-3 text-body text-[var(--ink)]"
          >
            <CheckIcon className="mt-0.5 h-5 w-5 shrink-0" />
            <span className="flex-1">{notice}</span>
            <button
              type="button"
              onClick={() => setNotice(null)}
              aria-label="Dismiss notice"
              className="rounded-lg border-2 border-[var(--line)] p-1 hover:bg-[var(--inverse)] hover:text-[var(--inverse-ink)]"
            >
              <CloseIcon className="h-4 w-4" />
            </button>
          </div>
        )}

        {reminderDue && !dismissedReminders.has("scan") && (
          <ReminderBanner
            kind="scan"
            title="Time for a quick review"
            description={
              lastScanAt
                ? `Your last scan was ${formatDateTime(lastScanAt)}.`
                : "You haven't run a scan yet."
            }
            actionLabel="Run Quick Cleanup"
            onAction={() => {
              dismissReminder("scan");
              runPreset(builtinPresets[0]);
            }}
            onDismiss={() => dismissReminder("scan")}
            disabled={scanState === "scanning" || cleaning}
          />
        )}

        {storageAlert && !dismissedReminders.has(`storage:${storageAlert.folder}`) && (
          <ReminderBanner
            kind="storage"
            title={`${storageAlert.folder} is growing`}
            description={`${formatBytes(storageAlert.bytes)} in use · alert at ${formatBytes(storageAlert.thresholdBytes)}`}
            actionLabel="Review with Quick Cleanup"
            onAction={() => {
              dismissReminder(`storage:${storageAlert.folder}`);
              runPreset(builtinPresets[0]);
            }}
            onDismiss={() => dismissReminder(`storage:${storageAlert.folder}`)}
            disabled={scanState === "scanning" || cleaning}
          />
        )}

        {appState?.lastScan && scanState === "ready" && restoredFromLastScan && (
          <div className="rounded-xl border-2 border-dashed border-[var(--line)] px-4 py-2.5 text-small text-[var(--ink)]">
            Previous results from {formatDateTime(appState.lastScan.timestamp)} ·{" "}
            {formatCount(appState.lastScan.result.scannedFiles)} files checked
          </div>
        )}

        {cleanupResult && (cleanupResult.moved > 0 || cleanupResult.failed.length > 0) && (
          <div
            role="status"
            aria-live="polite"
            className={`flex items-start gap-3 rounded-xl border-2 px-4 py-3 text-body font-normal text-[var(--ink)] ${
              cleanupResult.failed.length > 0 ? "border-dashed border-[var(--line)]" : "border-[var(--line)]"
            }`}
          >
            {cleanupResult.failed.length > 0 ? (
              <AlertIcon className="mt-0.5 h-5 w-5 shrink-0" />
            ) : (
              <CheckIcon className="mt-0.5 h-5 w-5 shrink-0" />
            )}
            <div className="min-w-0 flex-1">
              <p>
                {cleanupResult.moved > 0
                  ? `${formatCount(cleanupResult.moved)} ${
                      cleanupResult.moved === 1 ? "file" : "files"
                    } moved to the Recycle Bin · ${formatBytes(cleanupResult.freedBytes)} freed`
                  : `No files were moved. ${cleanupResult.failed.length} failed.`}
              </p>
              {cleanupResult.failed.length > 0 && (
                <details className="mt-2 text-small">
                  <summary className="cursor-pointer font-normal underline">View failed files</summary>
                  <ul className="mt-2 space-y-1 break-all">
                    {cleanupResult.failed.map((failure) => (
                      <li key={failure.path}>
                        <span className="underline underline-offset-2">{failure.path}</span> —{" "}
                        {failure.error}
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </div>
            <button
              type="button"
              onClick={() => setCleanupResult(null)}
              aria-label="Dismiss cleanup result"
              className="rounded-lg border-2 border-[var(--line)] p-1 hover:bg-[var(--inverse)] hover:text-[var(--inverse-ink)]"
            >
              <CloseIcon className="h-4 w-4" />
            </button>
          </div>
        )}

        <div className="grid flex-1 gap-5 xl:grid-cols-[320px_minmax(0,1fr)]">
          <aside className="flex flex-col gap-5">
            <PresetBar
              presets={presets}
              busy={scanState === "scanning" || cleaning}
              onRun={runPreset}
              onSave={(name) => void savePreset(name)}
              onDelete={(id) => void deletePreset(id)}
            />
            <FolderSelection
              folders={folders}
              disabled={scanState === "scanning" || cleaning}
              onAdd={() => void addFolder()}
              onRemove={removeFolder}
              onReset={() => void loadDefaults()}
            />
            <ScanPanel
              settings={settings}
              scanning={scanState === "scanning"}
              canScan={folders.length > 0 && !cleaning}
              progress={progress}
              onScan={() => void runScan()}
              onCancel={() => void cancelScan()}
            />
            <QuickActions
              onOpen={openSettings}
              onHelp={() => {
                setUpdateMessage(null);
                setInfoOpen(true);
              }}
            />
          </aside>

          <main className="flex min-w-0 flex-col gap-5">
            <ViewTabs
              active={view}
              onChange={(next) => {
                setSettingsFocus(null);
                setView(next);
              }}
            />

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <SummaryCard
                label="Space scanned"
                value={formatBytes(summary?.scannedBytes ?? 0)}
                hint={`${formatCount(summary?.scannedFiles ?? 0)} files checked`}
              />
              <SummaryCard
                label="Candidates found"
                value={formatCount(files.length)}
                hint={`${formatBytes(candidateBytes)} available`}
                tone="accent"
              />
              <SummaryCard
                label="Duplicate space"
                value={formatBytes(duplicateBytes)}
                hint={`${formatCount(duplicateGroups.length)} groups found`}
                tone="accent"
              />
              <SummaryCard
                label="Space freed"
                value={formatBytes(totalFreed)}
                hint={`${formatCount(history.filter((entry) => entry.kind === "cleanup").length)} cleanups recorded`}
                tone="success"
              />
            </div>

            {view === "clean" && (
              <section className="flex min-h-[420px] flex-col overflow-hidden rounded-2xl border-2 border-[var(--line)] bg-[var(--surface)]">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b-2 border-[var(--line)] px-5 py-4">
                  <div>
                    <h2 className="text-title font-normal text-[var(--ink)]">Cleanup candidates</h2>
                    <p className="mt-0.5 text-small text-[var(--ink)]">
                      Review each file and why it matched before choosing. Double-click a row or
                      use the folder icon to show it in Explorer.
                    </p>
                  </div>
                  <CategoryTabs
                    active={activeCategory}
                    counts={counts}
                    onSelect={setActiveCategory}
                  />
                </div>

                <div className="flex-1">
                  {scanState === "idle" && (
                    <Placeholder
                      icon={<SearchIcon className="h-7 w-7" />}
                      title="Ready to scan"
                      description="Pick a quick preset above, or choose your folders and click Scan folders."
                    />
                  )}

                  {scanState === "scanning" && (
                    <div
                      role="status"
                      aria-live="polite"
                      className="flex h-full min-h-[280px] flex-col items-center justify-center gap-3 text-center"
                    >
                      <SpinnerIcon className="h-8 w-8 text-[var(--ink)]" />
                      <p className="text-title text-[var(--ink)]">Scanning your folders...</p>
                      <p className="text-body text-[var(--ink)]">
                        {formatCount(progress.scannedFiles)} files checked ·{" "}
                        {formatCount(progress.candidates)} candidates found
                      </p>
                      <p className="max-w-md truncate text-small" title={progress.currentFolder}>
                        {progress.currentFolder || "Preparing"}
                      </p>
                    </div>
                  )}

                  {scanState === "error" && (
                    <Placeholder
                      icon={<AlertIcon className="h-7 w-7" />}
                      title="Scan didn't complete"
                      description="Check the message above and try again."
                      action={
                        <button
                          type="button"
                          onClick={() => void runScan()}
                          className="rounded-xl border-2 border-[var(--line)] bg-[var(--inverse)] px-4 py-2 text-body font-normal text-[var(--inverse-ink)] hover:bg-[var(--surface)] hover:text-[var(--ink)]"
                        >
                          Try again
                        </button>
                      }
                    />
                  )}

                  {scanState === "ready" && visibleFiles.length === 0 && (
                    <Placeholder
                      icon={<CheckIcon className="h-7 w-7" />}
                      title={files.length === 0 ? "No cleanup candidates found" : "Nothing in this category"}
                      description={
                        files.length === 0
                          ? "No large, old, duplicate, video, screenshot, or archive files were found in the selected folders."
                          : "Try another category tab to see the rest of the results."
                      }
                    />
                  )}

                  {scanState === "ready" && visibleFiles.length > 0 && (
                    <FileTable
                      files={visibleFiles}
                      selected={selected}
                      sortBy={sortBy}
                      onSortChange={setSortBy}
                      onToggle={toggleFile}
                      onToggleAll={toggleAllVisible}
                      onReveal={(path) => void revealFile(path)}
                    />
                  )}
                </div>

                {scanState === "ready" && files.length > 0 && (
                  <div className="sticky bottom-0 flex flex-wrap items-center justify-between gap-3 border-t-2 border-[var(--line)] bg-[var(--surface)] px-5 py-3">
                    <p className="text-body text-[var(--ink)]">
                      <span className="font-normal">
                        {formatCount(selectedFiles.length)} selected
                      </span>{" "}
                      · {formatBytes(selectedBytes)} can be reclaimed
                    </p>
                    <button
                      type="button"
                      onClick={() => requestCleanup("clean")}
                      disabled={selectedFiles.length === 0 || cleaning}
                      className="inline-flex items-center gap-2 rounded-xl border-2 border-[var(--line)] bg-[var(--inverse)] px-4 py-2.5 text-body font-normal text-[var(--inverse-ink)] hover:bg-[var(--surface)] hover:text-[var(--ink)] disabled:cursor-not-allowed disabled:border-dashed disabled:bg-[var(--surface)] disabled:text-[var(--ink)]"
                    >
                      <TrashIcon className="h-4 w-4" />
                      Move selected to Recycle Bin
                    </button>
                  </div>
                )}
              </section>
            )}

            {view === "duplicates" && (
              <section className="flex min-h-[420px] flex-col overflow-hidden rounded-2xl border-2 border-[var(--line)] bg-[var(--surface)]">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b-2 border-[var(--line)] px-5 py-4">
                  <div>
                    <h2 className="text-title font-normal text-[var(--ink)]">Duplicate files</h2>
                    <p className="mt-0.5 text-small text-[var(--ink)]">
                      Identical content, grouped for careful review. Double-click a row or use the
                      folder icon to show it in Explorer.
                    </p>
                  </div>
                  <p className="text-small tabular-nums text-[var(--ink)]">
                    {formatCount(duplicateGroups.length)} groups · {formatBytes(duplicateBytes)}{" "}
                    recoverable
                  </p>
                </div>

                <div className="flex-1">
                  {scanState === "idle" && (
                    <Placeholder
                      icon={<CopyIcon className="h-7 w-7" />}
                      title="Ready to find duplicates"
                      description="Run a scan to group files with identical content and keep one copy by default."
                    />
                  )}

                  {scanState === "scanning" && (
                    <div
                      role="status"
                      aria-live="polite"
                      className="flex h-full min-h-[280px] flex-col items-center justify-center gap-3 text-center"
                    >
                      <SpinnerIcon className="h-8 w-8 text-[var(--ink)]" />
                      <p className="text-title text-[var(--ink)]">Comparing file contents...</p>
                      <p className="text-body text-[var(--ink)]">
                        {formatCount(progress.scannedFiles)} files checked
                      </p>
                    </div>
                  )}

                  {scanState === "error" && (
                    <Placeholder
                      icon={<AlertIcon className="h-7 w-7" />}
                      title="Scan didn't complete"
                      description="Check the message above and try again."
                      action={
                        <button
                          type="button"
                          onClick={() => void runScan()}
                          className="rounded-xl border-2 border-[var(--line)] bg-[var(--inverse)] px-4 py-2 text-body font-normal text-[var(--inverse-ink)] hover:bg-[var(--surface)] hover:text-[var(--ink)]"
                        >
                          Try again
                        </button>
                      }
                    />
                  )}

                  {scanState === "ready" && duplicateGroups.length === 0 && (
                    <Placeholder
                      icon={<CheckIcon className="h-7 w-7" />}
                      title="No duplicates found"
                      description="No files with identical content were found in the selected folders."
                    />
                  )}

                  {scanState === "ready" && duplicateGroups.length > 0 && (
                    <DuplicateGroups
                      groups={duplicateGroups}
                      keptPaths={keptByGroup}
                      selected={duplicateSelected}
                      cleaning={cleaning}
                      onToggle={toggleDuplicate}
                      onKeep={keepDuplicate}
                      onCleanup={() => requestCleanup("duplicates")}
                      onReveal={(path) => void revealFile(path)}
                    />
                  )}
                </div>
              </section>
            )}

            {view === "history" && (
              <section className="overflow-hidden rounded-2xl border-2 border-[var(--line)] bg-[var(--surface)]">
                <HistoryView history={history} onClear={() => void clearHistory()} />
              </section>
            )}

            {view === "settings" && (
              <section className="overflow-hidden rounded-2xl border-2 border-[var(--line)] bg-[var(--surface)]">
                <SettingsView
                  settings={settings}
                  saving={savingSettings}
                  focusSection={settingsFocus}
                  onSave={(next) => void saveSettings(next)}
                />
              </section>
            )}
          </main>
        </div>
      </div>

      {onboardingOpen && <Onboarding onFinish={() => void finishOnboarding()} />}

      {infoOpen && (
        <InfoDialog
          diagnostics={diagnostics}
          updating={updating}
          updateMessage={updateMessage}
          availableVersion={availableVersion}
          onCheckUpdates={() => void checkUpdates()}
          onInstallUpdate={() => void installUpdate()}
          onClose={() => setInfoOpen(false)}
        />
      )}

      {confirmOpen && (
        <ConfirmDialog
          files={cleanupFiles}
          cleaning={cleaning}
          onCancel={() => setConfirmOpen(false)}
          onConfirm={() => void cleanupSelected()}
        />
      )}
    </div>
  );
}

export default App;
