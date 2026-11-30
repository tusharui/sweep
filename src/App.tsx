import { useEffect, useMemo, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { open } from "@tauri-apps/plugin-dialog";
import { CategoryTabs } from "./components/CategoryTabs";
import { ConfirmDialog } from "./components/ConfirmDialog";
import { FolderSelection } from "./components/FolderSelection";
import {
  AlertIcon,
  CheckIcon,
  CloseIcon,
  SearchIcon,
  ShieldIcon,
  SpinnerIcon,
  TrashIcon,
} from "./components/icons";
import { ScanPanel } from "./components/ScanPanel";
import { FileTable } from "./components/FileTable";
import { SummaryCard } from "./components/SummaryCard";
import { formatBytes, formatCount } from "./lib/format";
import type {
  CategoryFilter,
  CleanupResult,
  ScanProgress,
  ScanResult,
  ScannedFile,
  SortKey,
} from "./types";

type ScanState = "idle" | "scanning" | "ready" | "error";

const emptyProgress: ScanProgress = {
  scannedFiles: 0,
  candidates: 0,
  currentFolder: "",
};

function toMessage(error: unknown): string {
  if (typeof error === "string") return error;
  if (error instanceof Error) return error.message;
  try {
    return JSON.stringify(error);
  } catch {
    return "Something went wrong.";
  }
}

function App() {
  const [folders, setFolders] = useState<string[]>([]);
  const [scanState, setScanState] = useState<ScanState>("idle");
  const [progress, setProgress] = useState<ScanProgress>(emptyProgress);
  const [files, setFiles] = useState<ScannedFile[]>([]);
  const [summary, setSummary] = useState<ScanResult | null>(null);
  const [activeCategory, setActiveCategory] = useState<CategoryFilter>("all");
  const [sortBy, setSortBy] = useState<SortKey>("size");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [cleaning, setCleaning] = useState(false);
  const [cleanupResult, setCleanupResult] = useState<CleanupResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    invoke<string[]>("default_folders")
      .then(setFolders)
      .catch((reason: unknown) => {
        setFolders([]);
        setError(toMessage(reason));
      });
  }, []);

  useEffect(() => {
    let unlisten: (() => void) | undefined;

    listen<ScanProgress>("scan-progress", (event) => {
      setProgress(event.payload);
    })
      .then((fn) => {
        unlisten = fn;
      })
      .catch(() => undefined);

    return () => unlisten?.();
  }, []);

  const counts = useMemo(
    () => ({
      all: files.length,
      large: files.filter((file) => file.categories.includes("large")).length,
      old: files.filter((file) => file.categories.includes("old")).length,
      installer: files.filter((file) => file.categories.includes("installer")).length,
    }),
    [files],
  );

  const candidateBytes = useMemo(
    () => files.reduce((total, file) => total + file.size, 0),
    [files],
  );

  const selectedFiles = useMemo(
    () => files.filter((file) => selected.has(file.path)),
    [files, selected],
  );

  const selectedBytes = useMemo(
    () => selectedFiles.reduce((total, file) => total + file.size, 0),
    [selectedFiles],
  );

  const visibleFiles = useMemo(() => {
    const filtered = files.filter(
      (file) => activeCategory === "all" || file.categories.includes(activeCategory),
    );

    return [...filtered].sort((a, b) => {
      if (sortBy === "size") return b.size - a.size;
      if (sortBy === "modified") return b.modifiedAt - a.modifiedAt;
      return a.name.localeCompare(b.name);
    });
  }, [files, activeCategory, sortBy]);

  function clearResults() {
    setFiles([]);
    setSummary(null);
    setSelected(new Set());
    setActiveCategory("all");
    setScanState("idle");
    setCleanupResult(null);
    setProgress(emptyProgress);
  }

  async function loadDefaults() {
    try {
      const defaults = await invoke<string[]>("default_folders");
      setFolders(defaults);
      clearResults();
      setError(null);
    } catch (reason) {
      setError(toMessage(reason));
    }
  }

  async function addFolder() {
    try {
      const selection = await open({
        directory: true,
        multiple: true,
        title: "Choose folders to scan",
      });

      if (!selection) return;

      const picked = Array.isArray(selection) ? selection : [selection];
      setFolders((current) => Array.from(new Set([...current, ...picked])));
      clearResults();
      setError(null);
    } catch (reason) {
      setError(toMessage(reason));
    }
  }

  function removeFolder(folder: string) {
    setFolders((current) => current.filter((item) => item !== folder));
    clearResults();
  }

  async function runScan(preserveCleanupResult = false) {
    if (folders.length === 0) {
      setError("Add at least one folder before scanning.");
      return;
    }

    setScanState("scanning");
    setError(null);
    setFiles([]);
    setSummary(null);
    setSelected(new Set());
    setActiveCategory("all");
    setProgress(emptyProgress);
    if (!preserveCleanupResult) setCleanupResult(null);

    try {
      const result = await invoke<ScanResult>("scan_folders", { folders });
      setFiles(result.files);
      setSummary(result);
      setScanState("ready");
    } catch (reason) {
      setError(toMessage(reason));
      setScanState("error");
    }
  }

  function toggleFile(path: string) {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });
  }

  function toggleAllVisible(checked: boolean) {
    setSelected((current) => {
      const next = new Set(current);
      visibleFiles.forEach((file) => {
        if (checked) next.add(file.path);
        else next.delete(file.path);
      });
      return next;
    });
  }

  async function cleanupSelected() {
    if (selectedFiles.length === 0) return;

    setCleaning(true);
    setError(null);

    try {
      const result = await invoke<CleanupResult>("move_to_trash", {
        paths: selectedFiles.map((file) => file.path),
      });

      setCleanupResult(result);
      setConfirmOpen(false);
      setSelected(new Set());
      await runScan(true);
    } catch (reason) {
      setError(toMessage(reason));
      setConfirmOpen(false);
    } finally {
      setCleaning(false);
    }
  }

  return (
    <div className="min-h-screen bg-white text-black">
      <div className="mx-auto flex min-h-screen max-w-[1440px] flex-col gap-5 px-5 py-6 lg:px-8">
        <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border-2 border-black bg-white px-4 py-3">
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5" aria-hidden="true">
              <span className="h-3 w-3 rounded-full border-2 border-black" />
              <span className="h-3 w-3 rounded-full border-2 border-black" />
              <span className="h-3 w-3 rounded-full bg-black" />
            </div>
            <div className="h-7 w-px bg-black" />
            <div className="grid h-9 w-9 place-items-center rounded-xl border-2 border-black bg-black text-white">
              <ShieldIcon className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-headline font-normal tracking-tight text-black">Sweep</h1>
              <p className="text-small text-black">
                Find the biggest space-wasters and clean them up safely.
              </p>
            </div>
          </div>
          <div className="inline-flex items-center gap-2 rounded-full border-2 border-black px-3 py-1.5 text-small font-normal text-black">
            <ShieldIcon className="h-4 w-4" />
            Recycle Bin only — no permanent delete
          </div>
        </header>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-xl border-2 border-black px-4 py-3 text-body font-normal text-black"
          >
            <AlertIcon className="mt-0.5 h-5 w-5 shrink-0" />
            <span className="flex-1">{error}</span>
            <button
              type="button"
              onClick={() => setError(null)}
              aria-label="Dismiss error"
              className="rounded-lg border-2 border-black p-1 hover:bg-black hover:text-white"
            >
              <CloseIcon className="h-4 w-4" />
            </button>
          </div>
        )}

        {cleanupResult && (cleanupResult.moved > 0 || cleanupResult.failed.length > 0) && (
          <div
            className={`flex items-start gap-3 rounded-xl border-2 px-4 py-3 text-body font-normal text-black ${
              cleanupResult.failed.length > 0
                ? "border-dashed border-black"
                : "border-black"
            }`}
          >
            {cleanupResult.failed.length > 0 ? (
              <AlertIcon className="mt-0.5 h-5 w-5 shrink-0" />
            ) : (
              <CheckIcon className="mt-0.5 h-5 w-5 shrink-0" />
            )}
            <div className="min-w-0 flex-1">
              <p>
                {cleanupResult.moved > 0
                  ? `${formatCount(cleanupResult.moved)} ${
                      cleanupResult.moved === 1 ? "file" : "files"
                    } moved to the Recycle Bin · ${formatBytes(cleanupResult.freedBytes)} freed`
                  : `No files were moved. ${cleanupResult.failed.length} failed.`}
              </p>
              {cleanupResult.failed.length > 0 && (
                <details className="mt-2 text-small">
                  <summary className="cursor-pointer font-normal underline">View failed files</summary>
                  <ul className="mt-2 space-y-1 break-all">
                    {cleanupResult.failed.map((failure) => (
                      <li key={failure.path}>
                        <span className="underline underline-offset-2">{failure.path}</span> — {failure.error}
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </div>
            <button
              type="button"
              onClick={() => setCleanupResult(null)}
              aria-label="Dismiss cleanup result"
              className="rounded-lg border-2 border-black p-1 hover:bg-black hover:text-white"
            >
              <CloseIcon className="h-4 w-4" />
            </button>
          </div>
        )}

        <div className="grid flex-1 gap-5 xl:grid-cols-[320px_minmax(0,1fr)]">
          <aside className="flex flex-col gap-5">
            <FolderSelection
              folders={folders}
              disabled={scanState === "scanning" || cleaning}
              onAdd={addFolder}
              onRemove={removeFolder}
              onReset={loadDefaults}
            />
            <ScanPanel
              scanning={scanState === "scanning"}
              canScan={folders.length > 0 && !cleaning}
              progress={progress}
              onScan={() => void runScan()}
            />
          </aside>

          <main className="flex min-w-0 flex-col gap-5">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <SummaryCard
                label="Space scanned"
                value={formatBytes(summary?.scannedBytes ?? 0)}
                hint={`${formatCount(summary?.scannedFiles ?? 0)} files checked`}
              />
              <SummaryCard
                label="Candidates found"
                value={formatCount(files.length)}
                hint={`${formatBytes(candidateBytes)} available`}
                tone="accent"
              />
              <SummaryCard
                label="Selected to reclaim"
                value={formatBytes(selectedBytes)}
                hint={`${formatCount(selectedFiles.length)} selected`}
                tone="accent"
              />
              <SummaryCard
                label="Space freed"
                value={formatBytes(cleanupResult?.freedBytes ?? 0)}
                hint={
                  cleanupResult
                    ? `${formatCount(cleanupResult.moved)} moved to Recycle Bin`
                    : "Cleanup not run yet"
                }
                tone="success"
              />
            </div>

            <section className="flex min-h-[420px] flex-col overflow-hidden rounded-2xl border-2 border-black bg-white">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b-2 border-black px-5 py-4">
                <div>
                  <h2 className="text-title font-normal text-black">
                    Cleanup candidates
                  </h2>
                  <p className="mt-0.5 text-small font-normal text-black">
                    Review each file before choosing what to remove.
                  </p>
                </div>
                <CategoryTabs
                  active={activeCategory}
                  counts={counts}
                  onSelect={setActiveCategory}
                />
              </div>

              <div className="flex-1">
                {scanState === "idle" && (
                  <div className="flex h-full min-h-[280px] flex-col items-center justify-center gap-3 px-6 text-center">
                    <div className="rounded-2xl border-2 border-black p-4 text-black">
                      <SearchIcon className="h-7 w-7" />
                    </div>
                    <p className="font-normal text-black">Ready to scan</p>
                    <p className="max-w-sm text-body font-normal text-black">
                      Choose your folders and click{" "}
                      <span className="underline underline-offset-2">Scan folders</span> to find files
                      worth cleaning up.
                    </p>
                  </div>
                )}

                {scanState === "scanning" && (
                  <div className="flex h-full min-h-[280px] flex-col items-center justify-center gap-3 text-center">
                    <SpinnerIcon className="h-8 w-8 text-black" />
                    <p className="font-normal text-black">Scanning your folders...</p>
                    <p className="text-body font-normal text-black">
                      {formatCount(progress.scannedFiles)} files checked ·{" "}
                      {formatCount(progress.candidates)} candidates found
                    </p>
                  </div>
                )}

                {scanState === "error" && (
                  <div className="flex h-full min-h-[280px] flex-col items-center justify-center gap-3 px-6 text-center">
                    <div className="rounded-2xl border-2 border-black p-4 text-black">
                      <AlertIcon className="h-7 w-7" />
                    </div>
                    <p className="font-normal text-black">Scan didn't complete</p>
                    <button
                      type="button"
                      onClick={() => void runScan()}
                      className="rounded-xl border-2 border-black bg-black px-4 py-2 text-body font-normal text-white hover:bg-white hover:text-black"
                    >
                      Try again
                    </button>
                  </div>
                )}

                {scanState === "ready" && visibleFiles.length === 0 && (
                  <div className="flex h-full min-h-[280px] flex-col items-center justify-center gap-3 px-6 text-center">
                    <div className="rounded-2xl border-2 border-black p-4 text-black">
                      <CheckIcon className="h-7 w-7" />
                    </div>
                    <p className="font-normal text-black">
                      {files.length === 0
                        ? "No cleanup candidates found"
                        : "Nothing in this category"}
                    </p>
                    <p className="max-w-sm text-body font-normal text-black">
                      {files.length === 0
                        ? "No large, old, or installer files were found in the selected folders."
                        : "Try another category tab to see the rest of the results."}
                    </p>
                  </div>
                )}

                {scanState === "ready" && visibleFiles.length > 0 && (
                  <FileTable
                    files={visibleFiles}
                    selected={selected}
                    sortBy={sortBy}
                    onSortChange={setSortBy}
                    onToggle={toggleFile}
                    onToggleAll={toggleAllVisible}
                  />
                )}
              </div>

              {scanState === "ready" && files.length > 0 && (
                <div className="sticky bottom-0 flex flex-wrap items-center justify-between gap-3 border-t-2 border-black bg-white px-5 py-3">
                  <p className="text-body font-normal text-black">
                    <span className="font-normal underline underline-offset-2">
                      {formatCount(selectedFiles.length)} selected
                    </span>{" "}
                    · {formatBytes(selectedBytes)} can be reclaimed
                  </p>
                  <button
                    type="button"
                    onClick={() => setConfirmOpen(true)}
                    disabled={selectedFiles.length === 0 || cleaning}
                    className="inline-flex items-center gap-2 rounded-xl border-2 border-black bg-black px-4 py-2.5 text-body font-normal text-white hover:bg-white hover:text-black disabled:cursor-not-allowed disabled:border-dashed disabled:bg-white disabled:text-black"
                  >
                    <TrashIcon className="h-4 w-4" />
                    Move selected to Recycle Bin
                  </button>
                </div>
              )}
            </section>
          </main>
        </div>
      </div>

      {confirmOpen && (
        <ConfirmDialog
          files={selectedFiles}
          cleaning={cleaning}
          onCancel={() => setConfirmOpen(false)}
          onConfirm={() => void cleanupSelected()}
        />
      )}
    </div>
  );
}

export default App;
