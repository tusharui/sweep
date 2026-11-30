import { formatBytes, formatCount } from "../lib/format";
import type { ScanProgress, Settings } from "../types";
import { SearchIcon, SpinnerIcon } from "./icons";

interface ScanPanelProps {
  settings: Settings;
  scanning: boolean;
  canScan: boolean;
  progress: ScanProgress;
  onScan: () => void;
  onCancel: () => void;
}

export function ScanPanel({
  settings,
  scanning,
  canScan,
  progress,
  onScan,
  onCancel,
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
        <div role="status" className="mt-3">
          <div className="h-3 overflow-hidden border-2 border-black">
            <div className="scan-track h-full w-1/3 bg-black" />
          </div>

          <div className="mt-3 space-y-1 text-caption text-black">
            <p className="truncate" title={progress.currentFolder}>
              Current folder: {progress.currentFolder || "Preparing"}
            </p>
            <p className="tabular-nums">
              {formatCount(progress.scannedFiles)} files checked ·{" "}
              {formatBytes(progress.scannedBytes)} scanned
            </p>
            <p className="tabular-nums">
              {formatCount(progress.candidates)} candidates · {formatCount(progress.skipped)} skipped
            </p>
          </div>

          <button
            type="button"
            onClick={onCancel}
            className="mt-3 w-full rounded-xl border-2 border-black px-3 py-2 text-small text-black hover:bg-black hover:text-white"
          >
            Cancel scan
          </button>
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
