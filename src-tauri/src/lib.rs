use std::{
    collections::HashSet,
    fs,
    path::{Path, PathBuf},
    time::{SystemTime, UNIX_EPOCH},
};

use serde::Serialize;
use tauri::Emitter;
use walkdir::WalkDir;

const LARGE_FILE_BYTES: u64 = 100 * 1024 * 1024;
const OLD_FILE_DAYS: i64 = 30;

const CATEGORY_LARGE: &str = "large";
const CATEGORY_OLD: &str = "old";
const CATEGORY_INSTALLER: &str = "installer";

const LEFTOVER_EXTENSIONS: &[&str] = &[
    ".exe", ".msi", ".msix", ".appx", ".dmg", ".pkg", ".deb", ".rpm", ".apk", ".appimage",
    ".zip", ".rar", ".7z", ".tar", ".gz", ".bz2", ".xz", ".tgz", ".iso", ".img", ".vhd",
    ".vhdx", ".cab",
];

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct ScannedFile {
    path: String,
    name: String,
    location: String,
    size: u64,
    modified_at: i64,
    file_type: String,
    categories: Vec<String>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct ScanResult {
    files: Vec<ScannedFile>,
    scanned_files: usize,
    scanned_bytes: u64,
    skipped: usize,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct TrashFailure {
    path: String,
    error: String,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct CleanupResult {
    moved: usize,
    failed: Vec<TrashFailure>,
    freed_bytes: u64,
}

#[tauri::command]
fn default_folders() -> Vec<String> {
    [dirs::download_dir(), dirs::desktop_dir()]
        .into_iter()
        .flatten()
        .map(|path| path.to_string_lossy().into_owned())
        .collect()
}

#[tauri::command]
async fn scan_folders(folders: Vec<String>, app: tauri::AppHandle) -> Result<ScanResult, String> {
    tauri::async_runtime::spawn_blocking(move || scan_blocking(folders, app))
        .await
        .map_err(|error| error.to_string())?
}

fn scan_blocking(folders: Vec<String>, app: tauri::AppHandle) -> Result<ScanResult, String> {
    let mut files = Vec::new();
    let mut seen = HashSet::new();
    let mut scanned_files = 0usize;
    let mut scanned_bytes = 0u64;
    let mut skipped = 0usize;
    let now = unix_seconds(SystemTime::now());

    for folder in folders {
        let root = PathBuf::from(&folder);
        if !root.is_dir() {
            skipped += 1;
            continue;
        }

        let in_downloads = has_component(&root, "downloads");

        for entry in WalkDir::new(&root) {
            let entry = match entry {
                Ok(entry) => entry,
                Err(_) => {
                    skipped += 1;
                    continue;
                }
            };

            if !entry.file_type().is_file() {
                continue;
            }

            let path = entry.path();
            let path_string = path.to_string_lossy().into_owned();
            if !seen.insert(path_string.clone()) {
                continue;
            }

            let metadata = match entry.metadata() {
                Ok(metadata) => metadata,
                Err(_) => {
                    skipped += 1;
                    continue;
                }
            };

            let size = metadata.len();
            scanned_files += 1;
            scanned_bytes += size;

            let modified_at = metadata
                .modified()
                .ok()
                .map(unix_seconds)
                .unwrap_or(0);

            let categories = categorize(path, size, modified_at, in_downloads, now);
            if categories.is_empty() {
                continue;
            }

            let name = path
                .file_name()
                .map(|name| name.to_string_lossy().into_owned())
                .unwrap_or_else(|| path_string.clone());

            let location = path
                .parent()
                .unwrap_or(path)
                .to_string_lossy()
                .into_owned();

            files.push(ScannedFile {
                path: path_string,
                name,
                location,
                size,
                modified_at,
                file_type: file_type(path),
                categories,
            });

            if scanned_files % 25 == 0 {
                let _ = app.emit(
                    "scan-progress",
                    serde_json::json!({
                        "scannedFiles": scanned_files,
                        "candidates": files.len(),
                        "currentFolder": folder,
                    }),
                );
            }
        }

        let _ = app.emit(
            "scan-progress",
            serde_json::json!({
                "scannedFiles": scanned_files,
                "candidates": files.len(),
                "currentFolder": folder,
            }),
        );
    }

    files.sort_by(|a, b| b.size.cmp(&a.size));

    Ok(ScanResult {
        files,
        scanned_files,
        scanned_bytes,
        skipped,
    })
}

fn categorize(
    path: &Path,
    size: u64,
    modified_at: i64,
    in_downloads: bool,
    now: i64,
) -> Vec<String> {
    let mut categories = Vec::new();

    if size >= LARGE_FILE_BYTES {
        categories.push(CATEGORY_LARGE.to_string());
    }

    if in_downloads && modified_at > 0 && (now - modified_at) >= OLD_FILE_DAYS * 24 * 60 * 60 {
        categories.push(CATEGORY_OLD.to_string());
    }

    if is_leftover(path) {
        categories.push(CATEGORY_INSTALLER.to_string());
    }

    categories
}

fn is_leftover(path: &Path) -> bool {
    let name = path
        .file_name()
        .map(|name| name.to_string_lossy().to_lowercase())
        .unwrap_or_default();

    LEFTOVER_EXTENSIONS.iter().any(|extension| name.ends_with(extension))
}

fn file_type(path: &Path) -> String {
    path.extension()
        .map(|extension| extension.to_string_lossy().to_uppercase())
        .filter(|extension| !extension.is_empty())
        .unwrap_or_else(|| "FILE".to_string())
}

fn has_component(path: &Path, needle: &str) -> bool {
    path.components()
        .any(|component| component.as_os_str().to_string_lossy().eq_ignore_ascii_case(needle))
}

fn unix_seconds(time: SystemTime) -> i64 {
    time.duration_since(UNIX_EPOCH)
        .map(|duration| duration.as_secs() as i64)
        .unwrap_or(0)
}

#[tauri::command]
async fn move_to_trash(paths: Vec<String>) -> Result<CleanupResult, String> {
    tauri::async_runtime::spawn_blocking(move || trash_blocking(paths))
        .await
        .map_err(|error| error.to_string())?
}

fn trash_blocking(paths: Vec<String>) -> Result<CleanupResult, String> {
    let mut seen = HashSet::new();
    let mut moved = 0usize;
    let mut freed_bytes = 0u64;
    let mut failed = Vec::new();

    for path in paths {
        if !seen.insert(path.clone()) {
            continue;
        }

        let file = PathBuf::from(&path);
        if !file.is_file() {
            failed.push(TrashFailure {
                path,
                error: "File no longer exists or is not a regular file".to_string(),
            });
            continue;
        }

        let size = fs::metadata(&file).map(|metadata| metadata.len()).unwrap_or(0);

        match trash::delete(&file) {
            Ok(()) => {
                moved += 1;
                freed_bytes += size;
            }
            Err(error) => failed.push(TrashFailure {
                path,
                error: error.to_string(),
            }),
        }
    }

    Ok(CleanupResult {
        moved,
        failed,
        freed_bytes,
    })
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![
            default_folders,
            scan_folders,
            move_to_trash
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
