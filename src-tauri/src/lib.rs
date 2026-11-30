use std::{
    collections::{HashMap, HashSet},
    fs,
    io::Read,
    path::{Path, PathBuf},
    time::{SystemTime, UNIX_EPOCH},
};

use serde::{Deserialize, Serialize};
use tauri::Emitter;
use walkdir::WalkDir;

const CATEGORY_LARGE: &str = "large";
const CATEGORY_OLD: &str = "old";
const CATEGORY_INSTALLER: &str = "installer";
const CATEGORY_DUPLICATE: &str = "duplicate";
const CATEGORY_VIDEO: &str = "video";
const CATEGORY_SCREENSHOT: &str = "screenshot";
const CATEGORY_ARCHIVE: &str = "archive";

const INSTALLER_EXTENSIONS: &[&str] = &[
    ".exe", ".msi", ".msix", ".appx", ".dmg", ".pkg", ".deb", ".rpm", ".apk", ".appimage",
    ".cab",
];

const ARCHIVE_EXTENSIONS: &[&str] = &[
    ".zip", ".rar", ".7z", ".tar", ".gz", ".bz2", ".xz", ".tgz", ".iso", ".img", ".vhd",
    ".vhdx",
];

const VIDEO_EXTENSIONS: &[&str] = &[".mp4", ".mkv", ".mov", ".avi", ".webm", ".m4v", ".wmv"];

const IMAGE_EXTENSIONS: &[&str] = &[".png", ".jpg", ".jpeg", ".heic", ".webp"];

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
#[serde(default)]
struct Settings {
    large_file_mb: u64,
    old_file_days: u64,
    excluded_folders: Vec<String>,
    excluded_extensions: Vec<String>,
    protected_paths: Vec<String>,
}

impl Default for Settings {
    fn default() -> Self {
        Self {
            large_file_mb: 100,
            old_file_days: 30,
            excluded_folders: Vec::new(),
            excluded_extensions: Vec::new(),
            protected_paths: Vec::new(),
        }
    }
}

#[derive(Debug, Default, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
#[serde(default)]
struct HistoryEntry {
    id: String,
    timestamp: i64,
    kind: String,
    files: usize,
    failed: usize,
    freed_bytes: u64,
}

#[derive(Debug, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
#[serde(default)]
struct AppState {
    settings: Settings,
    history: Vec<HistoryEntry>,
}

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

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct DuplicateGroup {
    hash: String,
    size: u64,
    recoverable_bytes: u64,
    recommended_path: String,
    files: Vec<ScannedFile>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct ScanResult {
    files: Vec<ScannedFile>,
    duplicate_groups: Vec<DuplicateGroup>,
    duplicate_bytes: u64,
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

fn state_path() -> Result<PathBuf, String> {
    let directory = dirs::data_dir()
        .ok_or_else(|| "Could not find the local app data directory".to_string())?
        .join("Sweep");

    Ok(directory.join("state.json"))
}

fn load_state() -> AppState {
    let path = match state_path() {
        Ok(path) => path,
        Err(_) => return AppState::default(),
    };

    let contents = match fs::read_to_string(path) {
        Ok(contents) => contents,
        Err(_) => return AppState::default(),
    };

    serde_json::from_str(&contents).unwrap_or_default()
}

fn save_state(state: &AppState) -> Result<(), String> {
    let path = state_path()?;
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|error| error.to_string())?;
    }

    let contents = serde_json::to_string_pretty(state).map_err(|error| error.to_string())?;
    fs::write(path, contents).map_err(|error| error.to_string())
}

#[tauri::command]
fn get_app_state() -> Result<AppState, String> {
    Ok(load_state())
}

#[tauri::command]
fn update_settings(settings: Settings) -> Result<AppState, String> {
    let mut state = load_state();
    state.settings = settings;
    save_state(&state)?;
    Ok(state)
}

fn record_history(kind: &str, files: usize, failed: usize, freed_bytes: u64) {
    let mut state = load_state();
    let timestamp = unix_seconds(SystemTime::now());
    let id = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|duration| duration.as_nanos().to_string())
        .unwrap_or_else(|_| timestamp.to_string());

    state.history.insert(
        0,
        HistoryEntry {
            id,
            timestamp,
            kind: kind.to_string(),
            files,
            failed,
            freed_bytes,
        },
    );
    state.history.truncate(100);
    let _ = save_state(&state);
}

#[tauri::command]
fn clear_history() -> Result<AppState, String> {
    let mut state = load_state();
    state.history.clear();
    save_state(&state)?;
    Ok(state)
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
    tauri::async_runtime::spawn_blocking(move || {
        let settings = load_state().settings;
        scan_blocking(folders, settings, app)
    })
    .await
    .map_err(|error| error.to_string())?
}

fn scan_blocking(
    folders: Vec<String>,
    settings: Settings,
    app: tauri::AppHandle,
) -> Result<ScanResult, String> {
    let mut records = Vec::new();
    let mut seen = HashSet::new();
    let mut scanned_files = 0usize;
    let mut scanned_bytes = 0u64;
    let mut skipped = 0usize;
    let now = unix_seconds(SystemTime::now());

    for folder in folders {
        let root = PathBuf::from(&folder);
        if !root.is_dir() || is_excluded(&root, &settings) {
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

            if is_excluded(path, &settings) {
                skipped += 1;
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

            let categories = categorize(path, size, modified_at, in_downloads, now, &settings);

            let name = path
                .file_name()
                .map(|name| name.to_string_lossy().into_owned())
                .unwrap_or_else(|| path_string.clone());

            let location = path
                .parent()
                .unwrap_or(path)
                .to_string_lossy()
                .into_owned();

            records.push(ScannedFile {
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
                        "candidates": records.len(),
                        "currentFolder": folder,
                    }),
                );
            }
        }

        let _ = app.emit(
            "scan-progress",
            serde_json::json!({
                "scannedFiles": scanned_files,
                "candidates": records.len(),
                "currentFolder": folder,
            }),
        );
    }

    let duplicate_groups = find_duplicates(&mut records, &mut skipped);
    let duplicate_bytes = duplicate_groups
        .iter()
        .map(|group| group.recoverable_bytes)
        .sum();

    let mut files: Vec<ScannedFile> = records
        .into_iter()
        .filter(|file| !file.categories.is_empty())
        .collect();
    files.sort_by(|a, b| b.size.cmp(&a.size));

    record_history("scan", scanned_files, skipped, 0);

    Ok(ScanResult {
        files,
        duplicate_groups,
        duplicate_bytes,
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
    settings: &Settings,
) -> Vec<String> {
    let mut categories = Vec::new();
    let large_bytes = settings.large_file_mb.saturating_mul(1024 * 1024);
    let old_seconds = (settings.old_file_days * 24 * 60 * 60) as i64;
    let is_old = modified_at > 0 && now.saturating_sub(modified_at) >= old_seconds;

    if size >= large_bytes {
        categories.push(CATEGORY_LARGE.to_string());
        if has_extension(path, VIDEO_EXTENSIONS) {
            categories.push(CATEGORY_VIDEO.to_string());
        }
    }

    if in_downloads && is_old {
        categories.push(CATEGORY_OLD.to_string());
    }

    if is_screenshot(path) && is_old {
        categories.push(CATEGORY_SCREENSHOT.to_string());
    }

    if has_extension(path, ARCHIVE_EXTENSIONS) && is_old {
        categories.push(CATEGORY_ARCHIVE.to_string());
    }

    if has_extension(path, INSTALLER_EXTENSIONS) {
        categories.push(CATEGORY_INSTALLER.to_string());
    }

    categories
}

fn find_duplicates(records: &mut [ScannedFile], skipped: &mut usize) -> Vec<DuplicateGroup> {
    let mut by_size: HashMap<u64, Vec<usize>> = HashMap::new();

    for (index, file) in records.iter().enumerate() {
        if file.size > 0 {
            by_size.entry(file.size).or_default().push(index);
        }
    }

    let mut groups = Vec::new();

    for indices in by_size.values() {
        if indices.len() < 2 {
            continue;
        }

        let mut by_hash: HashMap<String, Vec<usize>> = HashMap::new();

        for &index in indices {
            match hash_file(Path::new(&records[index].path)) {
                Ok(hash) => by_hash.entry(hash).or_default().push(index),
                Err(_) => *skipped += 1,
            }
        }

        for (hash, mut matches) in by_hash {
            if matches.len() < 2 {
                continue;
            }

            matches.sort_by(|a, b| records[*a].path.cmp(&records[*b].path));
            let recommended_path = records[matches[0]].path.clone();
            let size = records[matches[0]].size;

            for &index in &matches {
                if !records[index].categories.iter().any(|c| c == CATEGORY_DUPLICATE) {
                    records[index].categories.push(CATEGORY_DUPLICATE.to_string());
                }
            }

            let files = matches
                .iter()
                .map(|&index| records[index].clone())
                .collect();

            groups.push(DuplicateGroup {
                hash,
                size,
                recoverable_bytes: size * (matches.len() - 1) as u64,
                recommended_path,
                files,
            });
        }
    }

    groups.sort_by(|a, b| b.recoverable_bytes.cmp(&a.recoverable_bytes));
    groups
}

fn hash_file(path: &Path) -> Result<String, String> {
    let mut file = fs::File::open(path).map_err(|error| error.to_string())?;
    let mut hasher = blake3::Hasher::new();
    let mut buffer = vec![0u8; 1024 * 1024];

    loop {
        let read = file.read(&mut buffer).map_err(|error| error.to_string())?;
        if read == 0 {
            break;
        }
        hasher.update(&buffer[..read]);
    }

    Ok(hasher.finalize().to_hex().to_string())
}

fn is_excluded(path: &Path, settings: &Settings) -> bool {
    let normalized = normalize_path(path);

    if settings
        .protected_paths
        .iter()
        .any(|protected| normalize_path(Path::new(protected)) == normalized)
    {
        return true;
    }

    if let Some(extension) = path.extension() {
        let extension = extension.to_string_lossy().to_lowercase();
        if settings
            .excluded_extensions
            .iter()
            .any(|item| item.trim_start_matches('.').eq_ignore_ascii_case(&extension))
        {
            return true;
        }
    }

    settings.excluded_folders.iter().any(|folder| {
        let folder = normalize_path(Path::new(folder));
        let folder = folder.trim_end_matches('/').to_string();
        normalized == folder || normalized.starts_with(&format!("{}/", folder))
    })
}

fn normalize_path(path: &Path) -> String {
    path.to_string_lossy().replace('\\', "/").to_lowercase()
}

fn has_extension(path: &Path, extensions: &[&str]) -> bool {
    let name = path
        .file_name()
        .map(|name| name.to_string_lossy().to_lowercase())
        .unwrap_or_default();

    extensions.iter().any(|extension| name.ends_with(extension))
}

fn is_screenshot(path: &Path) -> bool {
    let name = path
        .file_name()
        .map(|name| name.to_string_lossy().to_lowercase())
        .unwrap_or_default();

    has_extension(path, IMAGE_EXTENSIONS)
        && (name.contains("screenshot") || name.contains("screen shot") || name.contains("screen recording"))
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
    let settings = load_state().settings;
    let mut seen = HashSet::new();
    let mut moved = 0usize;
    let mut freed_bytes = 0u64;
    let mut failed = Vec::new();

    for path in paths {
        if !seen.insert(path.clone()) {
            continue;
        }

        let file = PathBuf::from(&path);
        if is_excluded(&file, &settings) {
            failed.push(TrashFailure {
                path,
                error: "Protected or excluded in Sweep settings".to_string(),
            });
            continue;
        }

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

    if moved > 0 {
        record_history("cleanup", moved, failed.len(), freed_bytes);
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
            get_app_state,
            update_settings,
            clear_history,
            scan_folders,
            move_to_trash
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
