import type { ViewKey } from "../types";

interface ViewTabsProps {
  active: ViewKey;
  onChange: (view: ViewKey) => void;
}

const views: Array<{ key: ViewKey; label: string }> = [
  { key: "clean", label: "Clean" },
  { key: "duplicates", label: "Duplicates" },
  { key: "history", label: "History" },
  { key: "settings", label: "Settings" },
];

export function ViewTabs({ active, onChange }: ViewTabsProps) {
  return (
    <div className="inline-flex overflow-hidden rounded-xl border-2 border-[var(--line)] bg-[var(--surface)]" role="tablist" aria-label="Sweep sections">
      {views.map((view, index) => {
        const isActive = view.key === active;

        return (
          <button
            key={view.key}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(view.key)}
            className={`px-4 py-1.5 text-body ${
              index > 0 ? "border-l-2 border-[var(--line)]" : ""
            } ${isActive ? "bg-[var(--inverse)] text-[var(--inverse-ink)]" : "bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--inverse)] hover:text-[var(--inverse-ink)]"}`}
          >
            {view.label}
          </button>
        );
      })}
    </div>
  );
}
