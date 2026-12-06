import { formatAge, formatBytes, formatDate } from "../lib/format";
import {
  CATEGORY_EXPLANATIONS,
  CATEGORY_LABELS,
  type Category,
  type ScannedFile,
  type SortKey,
} from "../types";
import { ChevronIcon, RevealIcon } from "./icons";

interface FileTableProps {
  files: ScannedFile[];
  selected: Set<string>;
  sortBy: SortKey;
  onSortChange: (sort: SortKey) => void;
  onToggle: (path: string) => void;
  onToggleAll: (checked: boolean) => void;
  onReveal: (path: string) => void;
}

const categoryStyles: Record<Category, string> = {
  large: "border-2 border-[var(--line)]",
  old: "border-2 border-dashed border-[var(--line)]",
  installer: "border-2 border-[var(--line)] bg-[var(--inverse)] text-[var(--inverse-ink)]",
  duplicate: "border-2 border-[var(--line)] underline underline-offset-2",
  video: "border-2 border-[var(--line)] uppercase",
  screenshot: "border-2 border-dashed border-[var(--line)] uppercase",
  archive: "border-2 border-[var(--line)] bg-[var(--inverse)] text-[var(--inverse-ink)] underline underline-offset-2",
};

function SortButton({
  label,
  sortKey,
  active,
  onSortChange,
}: {
  label: string;
  sortKey: SortKey;
  active: boolean;
  onSortChange: (sort: SortKey) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onSortChange(sortKey)}
      className={`inline-flex items-center gap-1 underline-offset-2 hover:underline ${
        active ? "font-normal underline" : "font-normal"
      }`}
    >
      {label}
      {active && <ChevronIcon className="h-3.5 w-3.5 rotate-180" />}
    </button>
  );
}

export function FileTable({
  files,
  selected,
  sortBy,
  onSortChange,
  onToggle,
  onToggleAll,
  onReveal,
}: FileTableProps) {
  const allSelected = files.length > 0 && files.every((file) => selected.has(file.path));

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[880px] border-collapse text-left text-body text-[var(--ink)]">
        <thead>
          <tr className="border-b-2 border-[var(--line)]">
            <th className="w-10 py-3 pl-5 pr-2">
              <input
                type="checkbox"
                checked={allSelected}
                onChange={(event) => onToggleAll(event.target.checked)}
                aria-label="Select all visible files"
                className="h-5 w-5 accent-black"
              />
            </th>
            <th className="px-3 py-3 font-normal">
              <SortButton
                label="File"
                sortKey="name"
                active={sortBy === "name"}
                onSortChange={onSortChange}
              />
            </th>
            <th className="px-3 py-3 font-normal">Location</th>
            <th className="px-3 py-3 text-right font-normal">
              <SortButton
                label="Size"
                sortKey="size"
                active={sortBy === "size"}
                onSortChange={onSortChange}
              />
            </th>
            <th className="px-3 py-3 font-normal">
              <SortButton
                label="Modified"
                sortKey="modified"
                active={sortBy === "modified"}
                onSortChange={onSortChange}
              />
            </th>
            <th className="px-3 py-3 pr-5 font-normal">Why it matched</th>
          </tr>
        </thead>
        <tbody>
          {files.map((file) => {
            const isSelected = selected.has(file.path);

            return (
              <tr
                key={file.path}
                onDoubleClick={(event) => {
                  if ((event.target as HTMLElement).closest("input, button")) return;
                  onReveal(file.path);
                }}
                className={`border-b border-[var(--line)] hover:bg-[var(--inverse)] hover:text-[var(--inverse-ink)] ${
                  isSelected ? "bg-[var(--inverse)] text-[var(--inverse-ink)]" : ""
                }`}
              >
                <td className="py-3 pl-5 pr-2 align-top">
                  <input
                    type="checkbox"
                    checked={isSelected}
                    onChange={() => onToggle(file.path)}
                    aria-label={`Select ${file.name}`}
                    className={`mt-0.5 h-5 w-5 ${
                      isSelected ? "accent-white" : "accent-black"
                    }`}
                  />
                </td>
                <td className="px-3 py-3 align-top">
                  <div className="flex items-start gap-2">
                    <div className="min-w-0">
                      <p className="max-w-[280px] truncate font-normal" title={file.name}>
                        {file.name}
                      </p>
                      <p className="mt-0.5 text-caption font-normal uppercase">{file.fileType}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onReveal(file.path)}
                      aria-label={`Show ${file.name} in Explorer`}
                      title="Show in Explorer"
                      className="shrink-0 rounded-lg border-2 border-current p-1 hover:bg-[var(--inverse)] hover:text-[var(--inverse-ink)]"
                    >
                      <RevealIcon className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </td>
                <td className="px-3 py-3 align-top">
                  <p className="max-w-[240px] truncate text-small" title={file.location}>
                    {file.location}
                  </p>
                </td>
                <td className="px-3 py-3 text-right align-top font-normal tabular-nums">
                  {formatBytes(file.size)}
                </td>
                <td className="px-3 py-3 align-top text-small">
                  <p className="font-normal">{formatDate(file.modifiedAt)}</p>
                  <p className="mt-0.5">{formatAge(file.modifiedAt)}</p>
                </td>
                <td className="px-3 py-3 pr-5 align-top">
                  <div className="flex flex-wrap gap-1.5">
                    {file.categories.map((category) => (
                      <span
                        key={category}
                        title={CATEGORY_EXPLANATIONS[category]}
                        className={`rounded-full px-2 py-0.5 text-caption font-normal ${categoryStyles[category]}`}
                      >
                        {CATEGORY_LABELS[category]}
                      </span>
                    ))}
                  </div>
                  <p className="mt-1.5 max-w-[280px] text-caption">
                    {file.categories
                      .map((category) => CATEGORY_EXPLANATIONS[category])
                      .join(" ")}
                  </p>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
