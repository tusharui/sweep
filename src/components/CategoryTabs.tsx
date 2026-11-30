import { formatCount } from "../lib/format";
import type { CategoryFilter } from "../types";

interface CategoryTabsProps {
  active: CategoryFilter;
  counts: Record<CategoryFilter, number>;
  onSelect: (filter: CategoryFilter) => void;
}

const filters: Array<{ key: CategoryFilter; label: string; fullLabel: string }> = [
  { key: "all", label: "All", fullLabel: "All candidates" },
  { key: "large", label: "Large", fullLabel: "Large files" },
  { key: "old", label: "Old", fullLabel: "Old downloads" },
  { key: "installer", label: "Installers", fullLabel: "Installers and archives" },
];

export function CategoryTabs({ active, counts, onSelect }: CategoryTabsProps) {
  return (
    <div
      className="inline-flex overflow-hidden rounded-xl border-2 border-black bg-white"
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
            aria-label={filter.fullLabel}
            title={filter.fullLabel}
            onClick={() => onSelect(filter.key)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-small font-normal transition-colors ${
              index > 0 ? "border-l-2 border-black" : ""
            } ${
              isActive
                ? "bg-black text-white"
                : "bg-white text-black hover:bg-black hover:text-white"
            }`}
          >
            {filter.label}
            <span className="tabular-nums">{formatCount(counts[filter.key])}</span>
          </button>
        );
      })}
    </div>
  );
}
