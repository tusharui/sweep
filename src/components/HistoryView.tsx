import { formatBytes, formatCount, formatDateTime } from "../lib/format";
import type { HistoryEntry } from "../types";
import { CheckIcon, TrashIcon } from "./icons";

interface HistoryViewProps {
  history: HistoryEntry[];
  onClear: () => void;
}

export function HistoryView({ history, onClear }: HistoryViewProps) {
  const totalFreed = history.reduce((total, entry) => total + entry.freedBytes, 0);
  const cleanups = history.filter((entry) => entry.kind === "cleanup");
  const totalFiles = cleanups.reduce((total, entry) => total + entry.files, 0);
  const failed = cleanups.reduce((total, entry) => total + entry.failed, 0);

  return (
    <div className="flex flex-col gap-5 p-5">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl border-2 border-[var(--line)] p-4">
          <p className="text-small uppercase tracking-wide text-[var(--ink)]">Total space freed</p>
          <p className="mt-1 text-stat tabular-nums text-[var(--ink)]">{formatBytes(totalFreed)}</p>
          <p className="mt-1 text-small text-[var(--ink)]">
            Across {formatCount(cleanups.length)} {cleanups.length === 1 ? "cleanup" : "cleanups"}
          </p>
        </div>
        <div className="rounded-2xl border-2 border-[var(--line)] p-4">
          <p className="text-small uppercase tracking-wide text-[var(--ink)]">Files moved safely</p>
          <p className="mt-1 text-stat tabular-nums text-[var(--ink)]">{formatCount(totalFiles)}</p>
          <p className="mt-1 text-small text-[var(--ink)]">
            {failed === 0 ? "No failed moves recorded" : `${formatCount(failed)} failed moves`}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[var(--line)] pb-3">
        <h2 className="text-title text-[var(--ink)]">Recent activity</h2>
        <button
          type="button"
          onClick={onClear}
          disabled={history.length === 0}
          className="inline-flex items-center gap-2 rounded-xl border-2 border-[var(--line)] bg-[var(--surface)] px-3 py-1.5 text-small font-normal text-[var(--ink)] hover:bg-[var(--inverse)] hover:text-[var(--inverse-ink)] disabled:cursor-not-allowed disabled:border-dashed"
        >
          <TrashIcon className="h-3.5 w-3.5" />
          Clear history
        </button>
      </div>

      {history.length === 0 ? (
        <div className="flex min-h-[240px] flex-col items-center justify-center gap-3 px-6 text-center">
          <div className="rounded-2xl border-2 border-[var(--line)] p-4 text-[var(--ink)]">
            <CheckIcon className="h-7 w-7" />
          </div>
          <p className="text-title text-[var(--ink)]">No cleanups yet</p>
          <p className="max-w-sm text-body text-[var(--ink)]">
            Once you move files to the Recycle Bin, each cleanup will appear here with the space it
            freed.
          </p>
        </div>
      ) : (
        <ul className="flex flex-col gap-2">
          {history.map((entry) => (
            <li
              key={entry.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-[var(--line)] px-4 py-3 hover:bg-[var(--inverse)] hover:text-[var(--inverse-ink)]"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full border-2 border-current px-2 py-0.5 text-caption">
                    {entry.kind === "scan" ? "Scan" : "Cleanup"}
                  </span>
                  <p className="text-body">{formatDateTime(entry.timestamp)}</p>
                </div>
                <p className="mt-0.5 text-caption">
                  {formatCount(entry.files)}{" "}
                  {entry.kind === "scan" ? "files checked" : "files moved"}
                  {entry.failed > 0
                    ? ` · ${formatCount(entry.failed)} ${entry.kind === "scan" ? "skipped" : "failed"}`
                    : ""}
                </p>
              </div>
              <p className="text-title tabular-nums">
                {entry.kind === "scan"
                  ? "No files moved"
                  : `${formatBytes(entry.freedBytes)} freed`}
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
