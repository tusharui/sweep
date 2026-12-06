import { useEffect, useState } from "react";
import { openUrl } from "@tauri-apps/plugin-opener";
import { useDialogFocus } from "../lib/useDialogFocus";
import { issueUrl } from "../lib/support";
import {
  CATEGORY_EXPLANATIONS,
  CATEGORY_LABELS,
  type Category,
  type Diagnostics,
} from "../types";
import { CheckIcon, CloseIcon } from "./icons";

interface InfoDialogProps {
  diagnostics: Diagnostics | null;
  updating: boolean;
  updateMessage: string | null;
  availableVersion: string | null;
  onCheckUpdates: () => void;
  onInstallUpdate: () => void;
  onClose: () => void;
}

type InfoTab = "how" | "categories" | "about";

const categoryOrder: Category[] = [
  "large",
  "video",
  "old",
  "screenshot",
  "archive",
  "installer",
  "duplicate",
];

export function InfoDialog({
  diagnostics,
  updating,
  updateMessage,
  availableVersion,
  onCheckUpdates,
  onInstallUpdate,
  onClose,
}: InfoDialogProps) {
  const dialogRef = useDialogFocus<HTMLDivElement>();
  const [tab, setTab] = useState<InfoTab>("how");

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  function openIssues() {
    void openUrl(issueUrl(diagnostics)).catch(() => undefined);
  }

  function copyDiagnostics() {
    if (!diagnostics) return;
    const text = `Sweep ${diagnostics.appVersion}\n${diagnostics.os} (${diagnostics.arch})`;
    void navigator.clipboard?.writeText(text).catch(() => undefined);
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--scrim)] p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="info-title"
        className="flex max-h-[88vh] w-full max-w-xl flex-col rounded-2xl border-2 border-[var(--line)] bg-[var(--surface)] p-5"
      >
        <div className="flex items-start justify-between gap-3 border-b-2 border-[var(--line)] pb-3">
          <div className="flex items-center gap-2">
            <img src="/sweep-logo.png" alt="" className="h-6 w-6 rounded-md object-cover" />
            <h2 id="info-title" className="text-title text-[var(--ink)]">
              Help and about Sweep
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close help"
            className="rounded-lg border-2 border-[var(--line)] p-1 hover:bg-[var(--inverse)] hover:text-[var(--inverse-ink)]"
          >
            <CloseIcon className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-3 inline-flex overflow-hidden rounded-xl border-2 border-[var(--line)]" role="tablist">
          {(
            [
              ["how", "How it works"],
              ["categories", "Categories"],
              ["about", "About"],
            ] as Array<[InfoTab, string]>
          ).map(([key, label], index) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={tab === key}
              onClick={() => setTab(key)}
              className={`px-3 py-1.5 text-small ${index > 0 ? "border-l-2 border-[var(--line)]" : ""} ${
                tab === key ? "bg-[var(--inverse)] text-[var(--inverse-ink)]" : "bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--inverse)] hover:text-[var(--inverse-ink)]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="mt-4 min-h-0 flex-1 overflow-y-auto pr-1">
          {tab === "how" && (
            <div className="space-y-3 text-body text-[var(--ink)]">
              <p>Sweep helps you recover space without risky automatic deletion.</p>
              <ol className="list-inside list-decimal space-y-1.5">
                <li>Choose folders or start a one-click preset.</li>
                <li>Sweep checks sizes and content hashes, then groups candidates by reason.</li>
                <li>You review every file and decide what to move.</li>
                <li>Selected files go to the Recycle Bin or Trash and can be restored.</li>
              </ol>
              <p className="rounded-xl border-2 border-[var(--line)] px-3 py-2 text-small">
                Sweep never touches system folders, cloud storage, or files you exclude or protect.
                Reminders and alerts only ask you to review — they never delete anything.
              </p>
            </div>
          )}

          {tab === "categories" && (
            <ul className="space-y-2">
              {categoryOrder.map((category) => (
                <li key={category} className="rounded-xl border-2 border-[var(--line)] px-3 py-2">
                  <p className="text-body text-[var(--ink)]">{CATEGORY_LABELS[category]}</p>
                  <p className="mt-0.5 text-caption text-[var(--ink)]">
                    {CATEGORY_EXPLANATIONS[category]}
                  </p>
                </li>
              ))}
            </ul>
          )}

          {tab === "about" && (
            <div className="space-y-3 text-body text-[var(--ink)]">
              <div className="rounded-xl border-2 border-[var(--line)] px-3 py-2">
                <p>Sweep {diagnostics?.appVersion ?? "unknown version"}</p>
                <p className="mt-0.5 text-caption">
                  {diagnostics ? `${diagnostics.os} (${diagnostics.arch})` : "Diagnostics unavailable"}
                </p>
              </div>
              <p className="text-small">
                Updates are checked against the official GitHub release. Nothing is installed
                without your confirmation.
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={onCheckUpdates}
                  disabled={updating}
                  className="rounded-xl border-2 border-[var(--line)] px-3 py-1.5 text-small hover:bg-[var(--inverse)] hover:text-[var(--inverse-ink)] disabled:cursor-not-allowed disabled:border-dashed"
                >
                  {updating ? "Checking..." : "Check for updates"}
                </button>
                {availableVersion && (
                  <button
                    type="button"
                    onClick={onInstallUpdate}
                    disabled={updating}
                    className="inline-flex items-center gap-1 rounded-xl border-2 border-[var(--line)] bg-[var(--inverse)] px-3 py-1.5 text-small text-[var(--inverse-ink)] hover:bg-[var(--surface)] hover:text-[var(--ink)] disabled:cursor-not-allowed"
                  >
                    <CheckIcon className="h-3.5 w-3.5" />
                    Install {availableVersion}
                  </button>
                )}
                <button
                  type="button"
                  onClick={openIssues}
                  className="rounded-xl border-2 border-[var(--line)] px-3 py-1.5 text-small hover:bg-[var(--inverse)] hover:text-[var(--inverse-ink)]"
                >
                  Report an issue
                </button>
                <button
                  type="button"
                  onClick={copyDiagnostics}
                  disabled={!diagnostics}
                  className="rounded-xl border-2 border-[var(--line)] px-3 py-1.5 text-small hover:bg-[var(--inverse)] hover:text-[var(--inverse-ink)] disabled:cursor-not-allowed disabled:border-dashed"
                >
                  Copy diagnostics
                </button>
              </div>
              {updateMessage && (
                <p
                  role="status"
                  aria-live="polite"
                  className="rounded-xl border-2 border-dashed border-[var(--line)] px-3 py-2 text-small"
                >
                  {updateMessage}
                </p>
              )}
              <p className="text-caption">
                Diagnostic sharing includes only the app version, OS, and architecture. It never
                includes file names or paths.
              </p>
            </div>
          )}
        </div>

        <div className="mt-4 flex justify-end border-t-2 border-[var(--line)] pt-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border-2 border-[var(--line)] bg-[var(--inverse)] px-4 py-2 text-body text-[var(--inverse-ink)] hover:bg-[var(--surface)] hover:text-[var(--ink)]"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
