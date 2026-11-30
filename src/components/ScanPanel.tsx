import { formatCount } from "../lib/format";
import type { ScanProgress, Settings } from "../types";
import { SearchIcon, SpinnerIcon } from "./icons";

interface ScanPanelProps {
  settings: Settings;
  scanning: boolean;
  canScan: boolean;
  progress: ScanProgress;
  onScan: () => void;
}

export function ScanPanel({
  settings,
  scanning,
  canScan,
  progress,
  onScan,
}: ScanPanelProps) {
  return (
    <section className="rounded-2xl border-2 border-black bg-white p-5">
      <h2 className="text-title font-normal text-black">Scan</h2>
      <p className="mt-1 text-small text-black">
        Looks for large files, old screenshots, duplicates, and leftover archives.
      </p>

      <button
        type="button"
        onClick={onScan}
        disabled={!canScan || scanning}
        className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border-2 border-black bg-black px-4 py-3 text-body font-normal text-white hover:bg-white hover:text-black disabled:cursor-not-allowed disabled:border-dashed disabled:bg-white disabled:text-black"
      >
        {scanning ? <SpinnerIcon className="h-4 w-4" /> : <SearchIcon className="h-4 w-4" />}
        {scanning ? "Scanning..." : "Scan folders"}
      </button>

      {scanning && (
        <div role="status" className="mt-4">
          <div className="flex items-center justify-between text-small font-normal text-black">
            <span>Scanning in progress</span>
            <span className="tabular-nums">
              {formatCount(progress.scannedFiles)} files · {formatCount(progress.candidates)} found
            </span>
          </div>
          <div className="mt-2 h-3 border-2 border-black">
            <div className="h-full w-1/2 bg-black" />
          </div>
          {progress.currentFolder && (
            <p className="mt-2 truncate text-caption text-black" title={progress.currentFolder}>
              {progress.currentFolder}
            </p>
          )}
        </div>
      )}

      <div className="mt-5 space-y-1.5 border-t-2 border-black pt-4 text-caption font-normal text-black">
        <p>• Large files: {settings.largeFileMb} MB or more</p>
        <p>• Old files: not modified in {settings.oldFileDays}+ days</p>
        <p>• Exact-content duplicates, grouped together</p>
        <p>• Installers, videos, screenshots, and archives</p>
      </div>
    </section>
  );
}
