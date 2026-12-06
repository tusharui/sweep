import { useEffect, useState } from "react";
import { open } from "@tauri-apps/plugin-dialog";
import type { ReminderFrequency, Settings, SettingsSection } from "../types";
import { CloseIcon, FolderIcon, PlusIcon, ShieldIcon } from "./icons";

interface SettingsViewProps {
  settings: Settings;
  saving: boolean;
  focusSection: SettingsSection | null;
  onSave: (settings: Settings) => void;
}

function ListRow({
  value,
  label,
  protectedItem,
  onRemove,
}: {
  value: string;
  label: string;
  protectedItem?: boolean;
  onRemove: () => void;
}) {
  const Icon = protectedItem ? ShieldIcon : FolderIcon;

  return (
    <li className="flex items-center gap-3 rounded-xl border-2 border-[var(--line)] px-3 py-2.5">
      <Icon className="h-4 w-4 shrink-0 text-[var(--ink)]" />
      <span className="min-w-0 flex-1 truncate text-small text-[var(--ink)]" title={value}>
        {value}
      </span>
      <button
        type="button"
        onClick={onRemove}
        aria-label={label}
        className="rounded-lg border-2 border-[var(--line)] p-1 text-[var(--ink)] hover:bg-[var(--inverse)] hover:text-[var(--inverse-ink)]"
      >
        <CloseIcon className="h-3.5 w-3.5" />
      </button>
    </li>
  );
}

export function SettingsView({ settings, saving, focusSection, onSave }: SettingsViewProps) {
  const [draft, setDraft] = useState<Settings>(settings);
  const [extensionInput, setExtensionInput] = useState("");
  const [error, setError] = useState<string | null>(null);
  const settingsKey = JSON.stringify(settings);

  useEffect(() => {
    setDraft(settings);
    // Only reset the draft when saved values actually change, not on every AppState object.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settingsKey]);

  function border(section: SettingsSection): string {
    return focusSection === section ? "border-4 border-[var(--line)]" : "border-2 border-[var(--line)]";
  }

  async function addFolderPaths() {
    try {
      setError(null);
      const selection = await open({
        directory: true,
        multiple: true,
        title: "Choose folders to exclude",
      });
      if (!selection) return;

      const picked = Array.isArray(selection) ? selection : [selection];
      setDraft((current) => ({
        ...current,
        excludedFolders: Array.from(new Set([...current.excludedFolders, ...picked])),
      }));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not open the folder picker.");
    }
  }

  async function addProtectedFiles() {
    try {
      setError(null);
      const selection = await open({
        multiple: true,
        title: "Choose files to protect",
      });
      if (!selection) return;

      const picked = Array.isArray(selection) ? selection : [selection];
      setDraft((current) => ({
        ...current,
        protectedPaths: Array.from(new Set([...current.protectedPaths, ...picked])),
      }));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not open the file picker.");
    }
  }

  function addExtension() {
    const value = extensionInput.trim().toLowerCase().replace(/^\.+/, "");
    if (!value) return;

    const normalized = `.${value}`;
    setDraft((current) => ({
      ...current,
      excludedExtensions: current.excludedExtensions.includes(normalized)
        ? current.excludedExtensions
        : [...current.excludedExtensions, normalized],
    }));
    setExtensionInput("");
  }

  return (
    <div className="flex flex-col gap-5 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-[var(--line)] pb-3">
        <div>
          <h2 className="text-title text-[var(--ink)]">Cleanup rules</h2>
          <p className="mt-0.5 text-small text-[var(--ink)]">
            Changes apply to common user folders only, never system areas.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onSave(draft)}
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-xl border-2 border-[var(--line)] bg-[var(--inverse)] px-4 py-2 text-body font-normal text-[var(--inverse-ink)] hover:bg-[var(--surface)] hover:text-[var(--ink)] disabled:cursor-not-allowed disabled:border-dashed disabled:bg-[var(--surface)] disabled:text-[var(--ink)]"
        >
          {saving ? "Saving..." : "Save settings"}
        </button>
      </div>

      {error && (
        <p role="alert" className="rounded-xl border-2 border-[var(--line)] px-3 py-2 text-small text-[var(--ink)]">
          {error}
        </p>
      )}

      <section className={`rounded-2xl bg-[var(--surface)] p-4 ${border("rules")}`}>
        <h3 className="text-title text-[var(--ink)]">Scan rules</h3>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1.5 rounded-2xl border-2 border-[var(--line)] p-4">
            <span className="text-small text-[var(--ink)]">Large file threshold</span>
            <span className="flex items-center gap-2">
              <input
                type="number"
                min={1}
                step={1}
                value={draft.largeFileMb}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    largeFileMb: Math.max(1, Math.round(Number(event.target.value) || 1)),
                  }))
                }
                className="w-24 rounded-lg border-2 border-[var(--line)] bg-[var(--surface)] px-2 py-1.5 text-body tabular-nums text-[var(--ink)]"
              />
              <span className="text-body text-[var(--ink)]">MB or more</span>
            </span>
            <span className="text-caption text-[var(--ink)]">
              Files at or above this size are suggested as large files and large videos.
            </span>
          </label>

          <label className="flex flex-col gap-1.5 rounded-2xl border-2 border-[var(--line)] p-4">
            <span className="text-small text-[var(--ink)]">Older than</span>
            <span className="flex items-center gap-2">
              <input
                type="number"
                min={1}
                step={1}
                value={draft.oldFileDays}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    oldFileDays: Math.max(1, Math.round(Number(event.target.value) || 1)),
                  }))
                }
                className="w-24 rounded-lg border-2 border-[var(--line)] bg-[var(--surface)] px-2 py-1.5 text-body tabular-nums text-[var(--ink)]"
              />
              <span className="text-body text-[var(--ink)]">days</span>
            </span>
            <span className="text-caption text-[var(--ink)]">
              Applies to old downloads, screenshots, and unused archives.
            </span>
          </label>
        </div>
      </section>

      <section className={`rounded-2xl bg-[var(--surface)] p-4 ${border("reminders")}`}>
        <h3 className="text-title text-[var(--ink)]">Reminders and storage alerts</h3>
        <p className="mt-1 text-small text-[var(--ink)]">
          Reminders open Sweep for review. Nothing is ever deleted automatically.
        </p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1.5 rounded-2xl border-2 border-[var(--line)] p-4">
            <span className="text-small text-[var(--ink)]">Scan reminder</span>
            <select
              value={draft.reminderFrequency}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  reminderFrequency: event.target.value as ReminderFrequency,
                }))
              }
              className="rounded-lg border-2 border-[var(--line)] bg-[var(--surface)] px-2 py-1.5 text-body text-[var(--ink)]"
            >
              <option value="off">Off</option>
              <option value="weekly">Weekly</option>
              <option value="monthly">Monthly</option>
            </select>
            <span className="text-caption text-[var(--ink)]">
              Shows a reminder in Sweep when it is time for another review.
            </span>
          </label>

          <label className="flex flex-col gap-1.5 rounded-2xl border-2 border-[var(--line)] p-4">
            <span className="text-small text-[var(--ink)]">Alert when Downloads exceeds</span>
            <span className="flex items-center gap-2">
              <input
                type="number"
                min={0}
                step={100}
                value={draft.storageAlertMb}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    storageAlertMb: Math.max(0, Math.round(Number(event.target.value) || 0)),
                  }))
                }
                className="w-28 rounded-lg border-2 border-[var(--line)] bg-[var(--surface)] px-2 py-1.5 text-body tabular-nums text-[var(--ink)]"
              />
              <span className="text-body text-[var(--ink)]">MB · 0 is off</span>
            </span>
            <span className="text-caption text-[var(--ink)]">
              Checks Downloads and Desktop when Sweep opens or finishes a scan.
            </span>
          </label>
        </div>
      </section>

      <section className={`rounded-2xl bg-[var(--surface)] p-4 ${border("reminders")}`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-title text-[var(--ink)]">Desktop notifications</h3>
            <p className="mt-1 text-small text-[var(--ink)]">
              Optional review-only alerts. Clicking a notification returns you to Sweep for a scan;
              nothing is deleted automatically.
            </p>
          </div>
          <button
            type="button"
            aria-pressed={draft.desktopNotifications}
            onClick={() =>
              setDraft((current) => ({
                ...current,
                desktopNotifications: !current.desktopNotifications,
              }))
            }
            className={`rounded-xl border-2 border-[var(--line)] px-4 py-2 text-small ${
              draft.desktopNotifications
                ? "bg-[var(--inverse)] text-[var(--inverse-ink)]"
                : "bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--inverse)] hover:text-[var(--inverse-ink)]"
            }`}
          >
            {draft.desktopNotifications ? "On" : "Off"}
          </button>
        </div>
      </section>

      <section className={`rounded-2xl bg-[var(--surface)] p-4 ${border("exclusions")}`}>
        <h3 className="text-title text-[var(--ink)]">Never scan these folders</h3>
        <p className="mt-1 text-small text-[var(--ink)]">
          Excluded folders and everything inside them stay out of scan results and suggestions.
        </p>
        <button
          type="button"
          onClick={() => void addFolderPaths()}
          className="mt-3 inline-flex items-center gap-2 rounded-xl border-2 border-dashed border-[var(--line)] px-3 py-2 text-small font-normal text-[var(--ink)] hover:bg-[var(--inverse)] hover:text-[var(--inverse-ink)]"
        >
          <FolderIcon className="h-4 w-4" />
          Add folders
        </button>
        <ul className="mt-3 space-y-2">
          {draft.excludedFolders.map((folder) => (
            <ListRow
              key={folder}
              value={folder}
              label={`Remove excluded folder ${folder}`}
              onRemove={() =>
                setDraft((current) => ({
                  ...current,
                  excludedFolders: current.excludedFolders.filter((item) => item !== folder),
                }))
              }
            />
          ))}
        </ul>
        {draft.excludedFolders.length === 0 && (
          <p className="mt-3 text-caption text-[var(--ink)]">No excluded folders yet.</p>
        )}
      </section>

      <section className={`rounded-2xl bg-[var(--surface)] p-4 ${border("exclusions")}`}>
        <h3 className="text-title text-[var(--ink)]">Never suggest these file types</h3>
        <p className="mt-1 text-small text-[var(--ink)]">
          Enter extensions such as <span className="underline underline-offset-2">psd</span> or{" "}
          <span className="underline underline-offset-2">.psd</span>.
        </p>
        <div className="mt-3 flex gap-2">
          <input
            value={extensionInput}
            onChange={(event) => setExtensionInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                addExtension();
              }
            }}
            placeholder="Extension"
            aria-label="Excluded file extension"
            className="min-w-0 flex-1 rounded-lg border-2 border-[var(--line)] bg-[var(--surface)] px-2 py-1.5 text-body text-[var(--ink)]"
          />
          <button
            type="button"
            onClick={addExtension}
            className="inline-flex items-center gap-1 rounded-xl border-2 border-[var(--line)] px-3 py-1.5 text-small font-normal text-[var(--ink)] hover:bg-[var(--inverse)] hover:text-[var(--inverse-ink)]"
          >
            <PlusIcon className="h-3.5 w-3.5" />
            Add
          </button>
        </div>
        <ul className="mt-3 space-y-2">
          {draft.excludedExtensions.map((extension) => (
            <ListRow
              key={extension}
              value={extension}
              label={`Remove excluded extension ${extension}`}
              onRemove={() =>
                setDraft((current) => ({
                  ...current,
                  excludedExtensions: current.excludedExtensions.filter(
                    (item) => item !== extension,
                  ),
                }))
              }
            />
          ))}
        </ul>
        {draft.excludedExtensions.length === 0 && (
          <p className="mt-3 text-caption text-[var(--ink)]">No excluded file types yet.</p>
        )}
      </section>

      <section className={`rounded-2xl bg-[var(--surface)] p-4 ${border("protected")}`}>
        <h3 className="text-title text-[var(--ink)]">Protected files</h3>
        <p className="mt-1 text-small text-[var(--ink)]">
          Protected files are never scanned or suggested for cleanup.
        </p>
        <button
          type="button"
          onClick={() => void addProtectedFiles()}
          className="mt-3 inline-flex items-center gap-2 rounded-xl border-2 border-dashed border-[var(--line)] px-3 py-2 text-small font-normal text-[var(--ink)] hover:bg-[var(--inverse)] hover:text-[var(--inverse-ink)]"
        >
          <ShieldIcon className="h-4 w-4" />
          Add protected files
        </button>
        <ul className="mt-3 space-y-2">
          {draft.protectedPaths.map((path) => (
            <ListRow
              key={path}
              value={path}
              label={`Remove protected file ${path}`}
              protectedItem
              onRemove={() =>
                setDraft((current) => ({
                  ...current,
                  protectedPaths: current.protectedPaths.filter((item) => item !== path),
                }))
              }
            />
          ))}
        </ul>
        {draft.protectedPaths.length === 0 && (
          <p className="mt-3 text-caption text-[var(--ink)]">No protected files yet.</p>
        )}
      </section>

      <div className="flex justify-end border-t-2 border-[var(--line)] pt-4">
        <button
          type="button"
          onClick={() => onSave(draft)}
          disabled={saving}
          className="rounded-xl border-2 border-[var(--line)] bg-[var(--inverse)] px-4 py-2.5 text-body font-normal text-[var(--inverse-ink)] hover:bg-[var(--surface)] hover:text-[var(--ink)] disabled:cursor-not-allowed disabled:border-dashed disabled:bg-[var(--surface)] disabled:text-[var(--ink)]"
        >
          {saving ? "Saving..." : "Save settings"}
        </button>
      </div>
    </div>
  );
}
