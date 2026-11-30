export type Category = "large" | "old" | "installer";
export type CategoryFilter = "all" | Category;

export interface ScannedFile {
  path: string;
  name: string;
  location: string;
  size: number;
  modifiedAt: number;
  fileType: string;
  categories: Category[];
}

export interface ScanResult {
  files: ScannedFile[];
  scannedFiles: number;
  scannedBytes: number;
  skipped: number;
}

export interface ScanProgress {
  scannedFiles: number;
  candidates: number;
  currentFolder: string;
}

export interface TrashFailure {
  path: string;
  error: string;
}

export interface CleanupResult {
  moved: number;
  failed: TrashFailure[];
  freedBytes: number;
}

export type SortKey = "size" | "modified" | "name";

export const CATEGORY_LABELS: Record<Category, string> = {
  large: "Large file",
  old: "Old download",
  installer: "Installer / archive",
};

export const FILTER_LABELS: Record<CategoryFilter, string> = {
  all: "All candidates",
  large: "Large files",
  old: "Old downloads",
  installer: "Installers & archives",
};
