import { useEffect } from "react";
import { formatBytes } from "../lib/format";
import { useDialogFocus } from "../lib/useDialogFocus";
import type { ScannedFile } from "../types";
import { AlertIcon, ShieldIcon, SpinnerIcon, TrashIcon } from "./icons";

interface ConfirmDialogProps {
  files: ScannedFile[];
  cleaning: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export function ConfirmDialog({ files, cleaning, onCancel, onConfirm }: ConfirmDialogProps) {
  const dialogRef = useDialogFocus<HTMLDivElement>();
  const totalBytes = files.reduce((total, file) => total + file.size, 0);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !cleaning) onCancel();
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [cleaning, onCancel]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--scrim)] p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !cleaning) onCancel();
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        className="w-full max-w-md rounded-2xl border-2 border-[var(--line)] bg-[var(--surface)] p-5 text-[var(--ink)]"
      >
        <div className="flex items-start gap-4">
          <div className="rounded-xl border-2 border-[var(--line)] p-3">
            <AlertIcon className="h-6 w-6" />
          </div>
          <div className="min-w-0 flex-1">
            <h2 id="confirm-title" className="text-title font-normal">
              Move {files.length} {files.length === 1 ? "file" : "files"} to the Recycle Bin?
            </h2>
            <p className="mt-1.5 text-body">
              This will free about{" "}
              <span className="underline underline-offset-2">{formatBytes(totalBytes)}</span>. Files are not
              permanently deleted and can be restored from the Recycle Bin.
            </p>
          </div>
        </div>

        {files.length > 0 && (
          <div className="mt-5 max-h-40 overflow-y-auto rounded-xl border-2 border-[var(--line)] p-3">
            <p className="mb-2 text-caption font-normal uppercase tracking-wide">Selected files</p>
            <ul className="space-y-1.5">
              {files.slice(0, 6).map((file) => (
                <li key={file.path} className="flex items-center justify-between gap-4 text-small">
                  <span className="truncate font-normal" title={file.path}>
                    {file.name}
                  </span>
                  <span className="shrink-0 tabular-nums">{formatBytes(file.size)}</span>
                </li>
              ))}
              {files.length > 6 && (
                <li className="text-small font-normal">+ {files.length - 6} more</li>
              )}
            </ul>
          </div>
        )}

        <div className="mt-4 flex items-center gap-2 text-small font-normal">
          <ShieldIcon className="h-4 w-4" />
          Safe cleanup: Recycle Bin only — no permanent delete.
        </div>

        <div className="mt-6 flex justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={cleaning}
            className="rounded-xl border-2 border-[var(--line)] bg-[var(--surface)] px-4 py-2.5 text-body font-normal text-[var(--ink)] hover:bg-[var(--inverse)] hover:text-[var(--inverse-ink)] disabled:cursor-not-allowed"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={cleaning || files.length === 0}
            className="inline-flex items-center gap-2 rounded-xl border-2 border-[var(--line)] bg-[var(--inverse)] px-4 py-2.5 text-body font-normal text-[var(--inverse-ink)] hover:bg-[var(--surface)] hover:text-[var(--ink)] disabled:cursor-not-allowed disabled:border-dashed disabled:bg-[var(--surface)] disabled:text-[var(--ink)]"
          >
            {cleaning ? <SpinnerIcon className="h-4 w-4" /> : <TrashIcon className="h-4 w-4" />}
            {cleaning ? "Moving..." : "Move to Recycle Bin"}
          </button>
        </div>
      </div>
    </div>
  );
}
