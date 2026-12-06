import { formatAge, formatBytes, formatCount, formatDate } from "../lib/format";
import type { DuplicateGroup } from "../types";
import { CheckIcon, CopyIcon, RevealIcon } from "./icons";

interface DuplicateGroupsProps {
  groups: DuplicateGroup[];
  keptPaths: Record<string, string>;
  selected: Set<string>;
  cleaning: boolean;
  onToggle: (path: string) => void;
  onKeep: (group: DuplicateGroup, path: string) => void;
  onCleanup: () => void;
  onReveal: (path: string) => void;
}

export function DuplicateGroups({
  groups,
  keptPaths,
  selected,
  cleaning,
  onToggle,
  onKeep,
  onCleanup,
  onReveal,
}: DuplicateGroupsProps) {
  const allFiles = groups.flatMap((group) => group.files);
  const selectedFiles = allFiles.filter((file) => selected.has(file.path));
  const selectedBytes = selectedFiles.reduce((total, file) => total + file.size, 0);
  const recoverableBytes = groups.reduce(
    (total, group) => total + group.size * Math.max(0, group.files.length - 1),
    0,
  );

  return (
    <div className="flex flex-col gap-4 p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[var(--line)] pb-3 text-small text-[var(--ink)]">
        <p className="tabular-nums">
          {formatCount(groups.length)} groups · {formatBytes(recoverableBytes)} can be recovered
        </p>
        <p>One copy stays in every group by default.</p>
      </div>

      {groups.map((group, index) => {
        const keptPath = keptPaths[group.hash] ?? group.recommendedPath;

        return (
          <section key={group.hash} className="rounded-2xl border-2 border-[var(--line)]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[var(--line)] px-4 py-3">
              <h3 className="text-title text-[var(--ink)]">
                Group {index + 1} · {formatCount(group.files.length)} identical copies
              </h3>
              <p className="text-small tabular-nums text-[var(--ink)]">
                {formatBytes(group.size)} each ·{" "}
                {formatBytes(group.size * Math.max(0, group.files.length - 1))} recoverable
              </p>
              <p className="w-full text-caption text-[var(--ink)]">
                Why suggested: a full content hash matched across all copies in this group.
              </p>
            </div>

            <div>
              {group.files.map((file) => {
                const isKept = file.path === keptPath;
                const isSelected = selected.has(file.path);

                return (
                  <div
                    key={file.path}
                    onDoubleClick={(event) => {
                      if ((event.target as HTMLElement).closest("input, button")) return;
                      onReveal(file.path);
                    }}
                    className={`flex flex-wrap items-center gap-3 border-b border-[var(--line)] px-4 py-3 last:border-b-0 ${
                      isSelected ? "bg-[var(--inverse)] text-[var(--inverse-ink)]" : "hover:bg-[var(--inverse)] hover:text-[var(--inverse-ink)]"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => onToggle(file.path)}
                      aria-label={`Remove duplicate ${file.name}`}
                      className={`h-5 w-5 ${isSelected ? "accent-white" : "accent-black"}`}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="max-w-[280px] truncate text-body" title={file.path}>
                          {file.name}
                        </p>
                        {isKept && (
                          <span className="inline-flex items-center gap-1 rounded-full border-2 border-current px-2 py-0.5 text-caption">
                            <CheckIcon className="h-3 w-3" />
                            Keep
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => onReveal(file.path)}
                          aria-label={`Show ${file.name} in Explorer`}
                          title="Show in Explorer"
                          className="inline-flex shrink-0 rounded-lg border-2 border-current p-1 hover:bg-[var(--inverse)] hover:text-[var(--inverse-ink)]"
                        >
                          <RevealIcon className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <p className="mt-0.5 max-w-[360px] truncate text-caption" title={file.location}>
                        {file.location}
                      </p>
                    </div>
                    <p className="text-small tabular-nums">{formatBytes(file.size)}</p>
                    <p className="text-caption">
                      {formatDate(file.modifiedAt)} · {formatAge(file.modifiedAt)}
                    </p>
                    {!isKept && (
                      <button
                        type="button"
                        onClick={() => onKeep(group, file.path)}
                        className="rounded-lg border-2 border-current px-2 py-1 text-caption hover:bg-[var(--surface)] hover:text-[var(--ink)]"
                      >
                        Keep this copy
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}

      <div className="sticky bottom-0 flex flex-wrap items-center justify-between gap-3 border-t-2 border-[var(--line)] bg-[var(--surface)] pt-3">
        <p className="text-body text-[var(--ink)]">
          <span className="underline underline-offset-2">
            {formatCount(selectedFiles.length)} duplicates selected
          </span>{" "}
          · {formatBytes(selectedBytes)} can be reclaimed
        </p>
        <button
          type="button"
          onClick={onCleanup}
          disabled={selectedFiles.length === 0 || cleaning}
          className="inline-flex items-center gap-2 rounded-xl border-2 border-[var(--line)] bg-[var(--inverse)] px-4 py-2.5 text-body font-normal text-[var(--inverse-ink)] hover:bg-[var(--surface)] hover:text-[var(--ink)] disabled:cursor-not-allowed disabled:border-dashed disabled:bg-[var(--surface)] disabled:text-[var(--ink)]"
        >
          <CopyIcon className="h-4 w-4" />
          Move duplicates to Recycle Bin
        </button>
      </div>
    </div>
  );
}
