import { FolderIcon, PlusIcon, RefreshIcon, CloseIcon } from "./icons";

interface FolderSelectionProps {
  folders: string[];
  disabled: boolean;
  onAdd: () => void;
  onRemove: (folder: string) => void;
  onReset: () => void;
}

function folderName(path: string): string {
  return path.split(/[\\/]/).filter(Boolean).pop() ?? path;
}

export function FolderSelection({
  folders,
  disabled,
  onAdd,
  onRemove,
  onReset,
}: FolderSelectionProps) {
  return (
    <section className="rounded-2xl border-2 border-[var(--line)] bg-[var(--surface)] p-5">
      <div className="flex items-center justify-between">
        <h2 className="text-title font-normal text-[var(--ink)]">Folders to scan</h2>
        <button
          type="button"
          onClick={onReset}
          disabled={disabled}
          className="inline-flex items-center gap-1 text-small font-normal text-[var(--ink)] underline underline-offset-2 disabled:cursor-not-allowed"
        >
          <RefreshIcon className="h-3.5 w-3.5" />
          Defaults
        </button>
      </div>
      <p className="mt-1 text-small text-[var(--ink)]">
        Downloads and Desktop are selected by default.
      </p>

      <div className="mt-4 space-y-2">
        {folders.length === 0 ? (
          <div className="rounded-xl border-2 border-dashed border-[var(--line)] px-3 py-6 text-center text-small font-normal text-[var(--ink)]">
            No folders selected yet.
          </div>
        ) : (
          folders.map((folder) => (
            <div
              key={folder}
              className="flex items-center gap-3 rounded-xl border-2 border-[var(--line)] px-3 py-2.5"
            >
              <FolderIcon className="h-5 w-5 shrink-0 text-[var(--ink)]" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-body font-normal text-[var(--ink)]">
                  {folderName(folder)}
                </p>
                <p className="truncate text-caption text-[var(--ink)]" title={folder}>
                  {folder}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onRemove(folder)}
                disabled={disabled}
                aria-label={`Remove ${folderName(folder)}`}
                className="rounded-lg border-2 border-[var(--line)] p-1 text-[var(--ink)] hover:bg-[var(--inverse)] hover:text-[var(--inverse-ink)] disabled:cursor-not-allowed"
              >
                <CloseIcon className="h-4 w-4" />
              </button>
            </div>
          ))
        )}
      </div>

      <button
        type="button"
        onClick={onAdd}
        disabled={disabled}
        className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[var(--line)] bg-[var(--surface)] px-3 py-2.5 text-body font-normal text-[var(--ink)] hover:bg-[var(--inverse)] hover:text-[var(--inverse-ink)] disabled:cursor-not-allowed"
      >
        <PlusIcon className="h-4 w-4" />
        Add folder
      </button>
    </section>
  );
}
