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
    <div className="inline-flex overflow-hidden rounded-xl border-2 border-black bg-white" role="tablist" aria-label="Sweep sections">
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
              index > 0 ? "border-l-2 border-black" : ""
            } ${isActive ? "bg-black text-white" : "bg-white text-black hover:bg-black hover:text-white"}`}
          >
            {view.label}
          </button>
        );
      })}
    </div>
  );
}
