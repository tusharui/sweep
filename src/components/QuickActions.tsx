import type { SettingsSection } from "../types";
import { FolderIcon, ShieldIcon } from "./icons";

interface QuickActionsProps {
  onOpen: (section: SettingsSection) => void;
  onHelp: () => void;
}

export function QuickActions({ onOpen, onHelp }: QuickActionsProps) {
  return (
    <section className="rounded-2xl border-2 border-black bg-white p-5">
      <h2 className="text-title font-normal text-black">Quick access</h2>
      <p className="mt-1 text-small text-black">
        Review what Sweep is allowed to touch.
      </p>
      <div className="mt-4 grid gap-2">
        <button
          type="button"
          onClick={() => onOpen("rules")}
          className="flex items-center gap-2 rounded-xl border-2 border-black px-3 py-2 text-left text-small hover:bg-black hover:text-white"
        >
          <ShieldIcon className="h-4 w-4 shrink-0" />
          All settings
        </button>
        <button
          type="button"
          onClick={() => onOpen("exclusions")}
          className="flex items-center gap-2 rounded-xl border-2 border-black px-3 py-2 text-left text-small hover:bg-black hover:text-white"
        >
          <FolderIcon className="h-4 w-4 shrink-0" />
          Excluded folders and types
        </button>
        <button
          type="button"
          onClick={() => onOpen("protected")}
          className="flex items-center gap-2 rounded-xl border-2 border-black px-3 py-2 text-left text-small hover:bg-black hover:text-white"
        >
          <ShieldIcon className="h-4 w-4 shrink-0" />
          Protected files
        </button>
        <button
          type="button"
          onClick={() => onOpen("reminders")}
          className="flex items-center gap-2 rounded-xl border-2 border-black px-3 py-2 text-left text-small hover:bg-black hover:text-white"
        >
          <FolderIcon className="h-4 w-4 shrink-0" />
          Reminders and alerts
        </button>
        <button
          type="button"
          onClick={onHelp}
          className="flex items-center gap-2 rounded-xl border-2 border-black px-3 py-2 text-left text-small hover:bg-black hover:text-white"
        >
          <ShieldIcon className="h-4 w-4 shrink-0" />
          How Sweep works / About
        </button>
      </div>
    </section>
  );
}
