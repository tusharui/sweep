import { formatCount } from "../lib/format";
import { FILTER_LABELS, type CategoryFilter } from "../types";

interface CategoryTabsProps {
  active: CategoryFilter;
  counts: Record<CategoryFilter, number>;
  onSelect: (filter: CategoryFilter) => void;
}

const filters: Array<{ key: CategoryFilter; short: string }> = [
  { key: "all", short: "All" },
  { key: "large", short: "Large" },
  { key: "old", short: "Old" },
  { key: "installer", short: "Installers" },
  { key: "duplicate", short: "Duplicates" },
  { key: "video", short: "Videos" },
  { key: "screenshot", short: "Screens" },
  { key: "archive", short: "Archives" },
];

export function CategoryTabs({ active, counts, onSelect }: CategoryTabsProps) {
  return (
    <div
      className="inline-flex max-w-full overflow-x-auto rounded-xl border-2 border-[var(--line)] bg-[var(--surface)]"
      role="tablist"
      aria-label="Cleanup categories"
    >
      {filters.map((filter, index) => {
        const isActive = filter.key === active;

        return (
          <button
            key={filter.key}
            type="button"
            role="tab"
            aria-selected={isActive}
            aria-label={FILTER_LABELS[filter.key]}
            title={FILTER_LABELS[filter.key]}
            onClick={() => onSelect(filter.key)}
            className={`inline-flex shrink-0 items-center gap-1.5 px-3 py-1.5 text-small ${
              index > 0 ? "border-l-2 border-[var(--line)]" : ""
            } ${isActive ? "bg-[var(--inverse)] text-[var(--inverse-ink)]" : "bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--inverse)] hover:text-[var(--inverse-ink)]"}`}
          >
            {filter.short}
            <span className="tabular-nums">{formatCount(counts[filter.key])}</span>
          </button>
        );
      })}
    </div>
  );
}
