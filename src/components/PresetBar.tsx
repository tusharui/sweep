import { useState } from "react";
import type { ScanPreset } from "../types";
import { PlusIcon, SearchIcon, TrashIcon } from "./icons";

interface PresetBarProps {
  presets: ScanPreset[];
  busy: boolean;
  onRun: (preset: ScanPreset) => void;
  onSave: (name: string) => void;
  onDelete: (id: string) => void;
}

export function PresetBar({ presets, busy, onRun, onSave, onDelete }: PresetBarProps) {
  const [name, setName] = useState("");

  function submit() {
    const trimmed = name.trim();
    if (!trimmed) return;
    onSave(trimmed);
    setName("");
  }

  return (
    <section className="rounded-2xl border-2 border-[var(--line)] bg-[var(--surface)] p-5">
      <h2 className="text-title font-normal text-[var(--ink)]">Quick scan</h2>
      <p className="mt-1 text-small text-[var(--ink)]">
        One click starts a review scan with these folders and rules.
      </p>

      <div className="mt-4 space-y-2">
        {presets.map((preset) => (
          <div key={preset.id} className="flex gap-2">
            <button
              type="button"
              onClick={() => onRun(preset)}
              disabled={busy}
              className="flex min-w-0 flex-1 items-center gap-3 rounded-xl border-2 border-[var(--line)] bg-[var(--surface)] px-3 py-2.5 text-left hover:bg-[var(--inverse)] hover:text-[var(--inverse-ink)] disabled:cursor-not-allowed disabled:border-dashed"
            >
              <SearchIcon className="h-4 w-4 shrink-0" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-body">{preset.name}</span>
                <span className="block truncate text-caption">{preset.description}</span>
              </span>
            </button>
            {!preset.builtin && (
              <button
                type="button"
                onClick={() => onDelete(preset.id)}
                disabled={busy}
                aria-label={`Delete preset ${preset.name}`}
                className="rounded-xl border-2 border-[var(--line)] p-2 hover:bg-[var(--inverse)] hover:text-[var(--inverse-ink)] disabled:cursor-not-allowed disabled:border-dashed"
              >
                <TrashIcon className="h-4 w-4" />
              </button>
            )}
          </div>
        ))}
      </div>

      <div className="mt-4 border-t-2 border-[var(--line)] pt-4">
        <p className="text-caption text-[var(--ink)]">Save your current folders and rules as a preset.</p>
        <div className="mt-2 flex gap-2">
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                submit();
              }
            }}
            placeholder="Preset name"
            aria-label="Preset name"
            disabled={busy}
            className="min-w-0 flex-1 rounded-lg border-2 border-[var(--line)] bg-[var(--surface)] px-2 py-1.5 text-small text-[var(--ink)]"
          />
          <button
            type="button"
            onClick={submit}
            disabled={busy || name.trim().length === 0}
            className="inline-flex items-center gap-1 rounded-xl border-2 border-[var(--line)] px-2.5 py-1.5 text-small hover:bg-[var(--inverse)] hover:text-[var(--inverse-ink)] disabled:cursor-not-allowed disabled:border-dashed"
          >
            <PlusIcon className="h-3.5 w-3.5" />
            Save
          </button>
        </div>
      </div>
    </section>
  );
}
