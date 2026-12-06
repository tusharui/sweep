use std::{
    collections::{HashMap, HashSet},
    fs,
    io::Read,
    path::{Path, PathBuf},
    sync::{
        atomic::{AtomicBool, AtomicU64, Ordering},
        Arc, Mutex,
    },
    time::{Duration, Instant, SystemTime, UNIX_EPOCH},
};

use rayon::prelude::*;
use serde::{Deserialize, Serialize};
use tauri::Emitter;
use tauri_plugin_notification::NotificationExt;
use walkdir::WalkDir;

static ACTIVE_SCAN: Mutex<Option<(u64, Arc<AtomicBool>)>> = Mutex::new(None);
static NEXT_SCAN_ID: AtomicU64 = AtomicU64::new(1);
static STATE_LOCK: Mutex<()> = Mutex::new(());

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
    reminder_frequency: String,
    storage_alert_mb: u64,
    desktop_notifications: bool,
    excluded_folders: Vec<String>,
    excluded_extensions: Vec<String>,
    protected_paths: Vec<String>,
}

impl Default for Settings {
    fn default() -> Self {
        Self {
            large_file_mb: 100,
            old_file_days: 30,
            reminder_frequency: "off".to_string(),
            storage_alert_mb: 0,
            desktop_notifications: false,
            excluded_folders: Vec::new(),
            excluded_extensions: Vec::new(),
            protected_paths: Vec::new(),
        }
    }
}

#[derive(Debug, Default, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
#[serde(default)]
struct SavedPreset {
    id: String,
    name: String,
    folders: Vec<String>,
    large_file_mb: u64,
    old_file_days: u64,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
struct PresetRules {
    #[serde(default)]
    large_file_mb: Option<u64>,
    #[serde(default)]
    old_file_days: Option<u64>,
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

#[derive(Debug, Clone, Serialize, Deserialize)]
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

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct DuplicateGroup {
    hash: String,
    size: u64,
    recoverable_bytes: u64,
    recommended_path: String,
    files: Vec<ScannedFile>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct ScanResult {
    files: Vec<ScannedFile>,
    duplicate_groups: Vec<DuplicateGroup>,
    duplicate_bytes: u64,
    scanned_files: usize,
    scanned_bytes: u64,
    skipped: usize,
    cancelled: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct LastScan {
    timestamp: i64,
    folders: Vec<String>,
    result: ScanResult,
}

#[derive(Debug, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
#[serde(default)]
struct AppState {
    settings: Settings,
    history: Vec<HistoryEntry>,
    onboarding_done: bool,
    presets: Vec<SavedPreset>,
    last_scan: Option<LastScan>,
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

#[derive(Debug, PartialEq)]
enum CleanupCheck {
    Ready { path: PathBuf, size: u64 },
    Skip { path: String, error: String },
}

fn check_cleanup_path(
    path: &str,
    seen: &mut HashSet<String>,
    settings: &Settings,
) -> Option<CleanupCheck> {
    if !seen.insert(path.to_string()) {
        return None;
    }

    let file = PathBuf::from(path);
    if is_excluded(&file, settings) {
        return Some(CleanupCheck::Skip {
            path: path.to_string(),
            error: "Protected or excluded in Sweep settings".to_string(),
        });
    }

    if !file.is_file() {
        return Some(CleanupCheck::Skip {
            path: path.to_string(),
            error: "File no longer exists or is not a regular file".to_string(),
        });
    }

    let size = fs::metadata(&file).map(|metadata| metadata.len()).unwrap_or(0);
    Some(CleanupCheck::Ready { path: file, size })
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct StorageAlert {
    folder: String,
    bytes: u64,
    threshold_bytes: u64,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct Diagnostics {
    app_name: String,
    app_version: String,
    os: String,
    arch: String,
}

fn state_path() -> Result<PathBuf, String> {
    let directory = dirs::data_dir()
        .ok_or_else(|| "Could not find the local app data directory".to_string())?
        .join("Sweep");

    Ok(directory.join("state.json"))
}

fn read_state_from(path: &Path) -> Result<AppState, String> {
    let contents = match fs::read_to_string(path) {
        Ok(contents) => contents,
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => {
            return Ok(AppState::default());
        }
        Err(error) => return Err(error.to_string()),
    };

    serde_json::from_str(&contents).map_err(|error| {
        let _ = fs::copy(path, path.with_extension("json.bak"));
        format!(
            "Saved state could not be read: {}. A backup was kept as state.json.bak.",
            error
        )
    })
}

fn load_state() -> AppState {
    state_path()
        .and_then(|path| read_state_from(&path))
        .unwrap_or_default()
}

fn write_state_atomically(path: &Path, state: &AppState) -> Result<(), String> {
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|error| error.to_string())?;
    }

    let temp = path.with_extension("json.tmp");
    let contents = serde_json::to_string_pretty(state).map_err(|error| error.to_string())?;
    fs::write(&temp, contents).map_err(|error| error.to_string())?;
    fs::rename(&temp, path).map_err(|error| error.to_string())
}

fn save_state(state: &AppState) -> Result<(), String> {
    write_state_atomically(&state_path()?, state)
}

#[tauri::command]
fn get_app_state() -> Result<AppState, String> {
    read_state_from(&state_path()?)
}

#[tauri::command]
fn update_settings(settings: Settings) -> Result<AppState, String> {
    let _guard = STATE_LOCK.lock().map_err(|error| error.to_string())?;
    let mut state = load_state();
    state.settings = settings;
    save_state(&state)?;
    Ok(state)
}

#[tauri::command]
fn complete_onboarding() -> Result<AppState, String> {
    let _guard = STATE_LOCK.lock().map_err(|error| error.to_string())?;
    let mut state = load_state();
    state.onboarding_done = true;
    save_state(&state)?;
    Ok(state)
}

#[tauri::command]
fn save_preset(preset: SavedPreset) -> Result<AppState, String> {
    let _guard = STATE_LOCK.lock().map_err(|error| error.to_string())?;
    let mut state = load_state();
    state.presets.retain(|existing| existing.id != preset.id);
    state.presets.push(preset);
    save_state(&state)?;
    Ok(state)
}

#[tauri::command]
fn delete_preset(id: String) -> Result<AppState, String> {
    let _guard = STATE_LOCK.lock().map_err(|error| error.to_string())?;
    let mut state = load_state();
    state.presets.retain(|preset| preset.id != id);
    save_state(&state)?;
    Ok(state)
}

fn record_history_in(state: &mut AppState, kind: &str, files: usize, failed: usize, freed_bytes: u64) {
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
}

fn record_history(kind: &str, files: usize, failed: usize, freed_bytes: u64) -> Result<(), String> {
    let _guard = STATE_LOCK.lock().map_err(|error| error.to_string())?;
    let mut state = load_state();
    record_history_in(&mut state, kind, files, failed, freed_bytes);
    save_state(&state)
}

#[tauri::command]
fn clear_history() -> Result<AppState, String> {
    let _guard = STATE_LOCK.lock().map_err(|error| error.to_string())?;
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
async fn scan_folders(
    folders: Vec<String>,
    rules: Option<PresetRules>,
    app: tauri::AppHandle,
) -> Result<ScanResult, String> {
    let scan_id = NEXT_SCAN_ID.fetch_add(1, Ordering::SeqCst);
    let cancel = Arc::new(AtomicBool::new(false));
    {
        let mut active = ACTIVE_SCAN.lock().map_err(|error| error.to_string())?;
        *active = Some((scan_id, cancel.clone()));
    }

    let joined = tauri::async_runtime::spawn_blocking(move || {
        let mut settings = load_state().settings;
        if let Some(rules) = rules {
            if let Some(value) = rules.large_file_mb {
                settings.large_file_mb = value.max(1);
            }
            if let Some(value) = rules.old_file_days {
                settings.old_file_days = value.max(1);
            }
        }

        scan_blocking(folders, settings, app, cancel)
    })
    .await;

    {
        let mut active = ACTIVE_SCAN.lock().map_err(|error| error.to_string())?;
        if active.as_ref().map(|(id, _)| *id == scan_id).unwrap_or(false) {
            *active = None;
        }
    }

    joined.map_err(|error| error.to_string())?
}

#[tauri::command]
fn cancel_scan(scan_id: Option<u64>) -> Result<(), String> {
    let active = ACTIVE_SCAN.lock().map_err(|error| error.to_string())?;
    if let Some((active_id, flag)) = active.as_ref() {
        if scan_id.map_or(true, |id| id == *active_id) {
            flag.store(true, Ordering::SeqCst);
        }
    }
    Ok(())
}

fn emit_progress(
    app: &tauri::AppHandle,
    scanned_files: usize,
    scanned_bytes: u64,
    candidates: usize,
    skipped: usize,
    folder: &str,
) {
    let _ = app.emit(
        "scan-progress",
        serde_json::json!({
            "scannedFiles": scanned_files,
            "scannedBytes": scanned_bytes,
            "candidates": candidates,
            "skipped": skipped,
            "currentFolder": folder,
        }),
    );
}

fn scan_blocking(
    folders: Vec<String>,
    settings: Settings,
    app: tauri::AppHandle,
    cancel: Arc<AtomicBool>,
) -> Result<ScanResult, String> {
    let mut records = Vec::new();
    let mut seen = HashSet::new();
    let mut scanned_files = 0usize;
    let mut scanned_bytes = 0u64;
    let mut skipped = 0usize;
    let now = unix_seconds(SystemTime::now());
    let mut last_emit = Instant::now() - Duration::from_millis(250);

    for folder in &folders {
        if cancel.load(Ordering::SeqCst) {
            break;
        }

        let root = PathBuf::from(folder);
        if !root.is_dir() || is_excluded(&root, &settings) {
            skipped += 1;
            continue;
        }

        let in_downloads = has_component(&root, "downloads");

        for entry in WalkDir::new(&root) {
            if cancel.load(Ordering::SeqCst) {
                break;
            }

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

            if scanned_files % 25 == 0 || last_emit.elapsed() >= Duration::from_millis(250) {
                emit_progress(
                    &app,
                    scanned_files,
                    scanned_bytes,
                    records
                        .iter()
                        .filter(|file| !file.categories.is_empty())
                        .count(),
                    skipped,
                    folder,
                );
                last_emit = Instant::now();
            }
        }

        emit_progress(
            &app,
            scanned_files,
            scanned_bytes,
            records
                .iter()
                .filter(|file| !file.categories.is_empty())
                .count(),
            skipped,
            folder,
        );
    }

    let cancelled = cancel.load(Ordering::SeqCst);
    let duplicate_groups = if cancelled {
        clear_duplicate_categories(&mut records);
        Vec::new()
    } else {
        find_duplicates(&mut records, &mut skipped, &cancel)
    };
    let duplicate_bytes = duplicate_groups
        .iter()
        .map(|group| group.recoverable_bytes)
        .sum();

    let mut files: Vec<ScannedFile> = records
        .into_iter()
        .filter(|file| !file.categories.is_empty())
        .collect();
    files.sort_by(|a, b| b.size.cmp(&a.size));

    if !cancelled {
        let stored = ScanResult {
            files: files.iter().take(200).cloned().collect(),
            duplicate_groups: duplicate_groups
                .iter()
                .map(|group| DuplicateGroup {
                    files: group.files.iter().take(10).cloned().collect(),
                    ..group.clone()
                })
                .collect(),
            duplicate_bytes,
            scanned_files,
            scanned_bytes,
            skipped,
            cancelled: false,
        };

        let Ok(_guard) = STATE_LOCK.lock() else {
            return Err("Could not lock saved state".to_string());
        };
        let mut state = load_state();
        record_history_in(&mut state, "scan", scanned_files, skipped, 0);
        state.last_scan = Some(LastScan {
            timestamp: unix_seconds(SystemTime::now()),
            folders: folders.clone(),
            result: stored,
        });
        save_state(&state).map_err(|error| {
            format!("Scan completed but results could not be saved: {}", error)
        })?;
    }

    Ok(ScanResult {
        files,
        duplicate_groups,
        duplicate_bytes,
        scanned_files,
        scanned_bytes,
        skipped,
        cancelled,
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
    let old_seconds = settings
        .old_file_days
        .saturating_mul(24 * 60 * 60)
        .min(i64::MAX as u64) as i64;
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

fn clear_duplicate_categories(records: &mut [ScannedFile]) {
    for record in records {
        record.categories.retain(|category| category != CATEGORY_DUPLICATE);
    }
}

fn find_duplicates(
    records: &mut [ScannedFile],
    skipped: &mut usize,
    cancel: &AtomicBool,
) -> Vec<DuplicateGroup> {
    if cancel.load(Ordering::SeqCst) {
        clear_duplicate_categories(records);
        return Vec::new();
    }

    let mut by_size: HashMap<u64, Vec<usize>> = HashMap::new();

    for (index, file) in records.iter().enumerate() {
        if file.size > 0 {
            by_size.entry(file.size).or_default().push(index);
        }
    }

    let mut groups = Vec::new();

    for indices in by_size.values() {
        if cancel.load(Ordering::SeqCst) {
            clear_duplicate_categories(records);
            return Vec::new();
        }

        if indices.len() < 2 {
            continue;
        }

        let hashed: Vec<Option<(usize, String)>> = indices
            .par_iter()
            .map(|&index| {
                if cancel.load(Ordering::SeqCst) {
                    return None;
                }

                hash_file(Path::new(&records[index].path), cancel)
                    .ok()
                    .map(|hash| (index, hash))
            })
            .collect();

        if cancel.load(Ordering::SeqCst) {
            clear_duplicate_categories(records);
            return Vec::new();
        }

        let mut by_hash: HashMap<String, Vec<usize>> = HashMap::new();
        for item in hashed {
            match item {
                Some((index, hash)) => by_hash.entry(hash).or_default().push(index),
                None => *skipped += 1,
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

fn hash_file(path: &Path, cancel: &AtomicBool) -> Result<String, String> {
    let mut file = fs::File::open(path).map_err(|error| error.to_string())?;
    let mut hasher = blake3::Hasher::new();
    let mut buffer = vec![0u8; 1024 * 1024];

    loop {
        if cancel.load(Ordering::SeqCst) {
            return Err("Hashing cancelled".to_string());
        }

        let read = file.read(&mut buffer).map_err(|error| error.to_string())?;
        if read == 0 {
            break;
        }
        hasher.update(&buffer[..read]);
    }

    Ok(hasher.finalize().to_hex().to_string())
}

#[tauri::command]
async fn storage_alert(threshold_mb: u64) -> Result<Option<StorageAlert>, String> {
    tauri::async_runtime::spawn_blocking(move || storage_alert_blocking(threshold_mb))
        .await
        .map_err(|error| error.to_string())?
}

fn storage_alert_blocking(threshold_mb: u64) -> Result<Option<StorageAlert>, String> {
    if threshold_mb == 0 {
        return Ok(None);
    }

    let candidates = [
        ("Downloads", dirs::download_dir()),
        ("Desktop", dirs::desktop_dir()),
    ];
    let threshold = threshold_mb.saturating_mul(1024 * 1024);
    let mut largest: Option<(String, u64)> = None;

    for (label, directory) in candidates {
        let Some(directory) = directory else {
            continue;
        };

        let mut bytes = 0u64;
        for entry in WalkDir::new(directory) {
            if let Ok(entry) = entry {
                if entry.file_type().is_file() {
                    if let Ok(metadata) = entry.metadata() {
                        bytes += metadata.len();
                    }
                }
            }
        }

        if bytes >= threshold && largest.as_ref().map_or(true, |(_, value)| bytes > *value) {
            largest = Some((label.to_string(), bytes));
        }
    }

    Ok(largest.map(|(folder, bytes)| StorageAlert {
        folder,
        bytes,
        threshold_bytes: threshold,
    }))
}

fn canonical_or_normalized(path: &Path) -> String {
    fs::canonicalize(path)
        .map(|canonical| normalize_path(&canonical))
        .unwrap_or_else(|_| normalize_path(path))
}

fn is_excluded(path: &Path, settings: &Settings) -> bool {
    let normalized = canonical_or_normalized(path);

    if settings
        .protected_paths
        .iter()
        .any(|protected| canonical_or_normalized(Path::new(protected)) == normalized)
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
    let raw = path.to_string_lossy();
    let raw = raw.strip_prefix(r"\\?\").unwrap_or(raw.as_ref());
    raw.replace('\\', "/").to_lowercase()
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
        && (name.contains("screenshot")
            || name.contains("screen shot")
            || name.contains("screen recording"))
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

fn path_within_roots(path: &Path, roots: &[PathBuf]) -> bool {
    let Ok(path) = fs::canonicalize(path) else {
        return false;
    };

    roots.iter().any(|root| {
        fs::canonicalize(root)
            .map(|root| path.starts_with(&root))
            .unwrap_or(false)
    })
}

fn trash_blocking(paths: Vec<String>) -> Result<CleanupResult, String> {
    let state = load_state();
    let settings = state.settings;
    let roots: Vec<PathBuf> = state
        .last_scan
        .as_ref()
        .map(|scan| scan.folders.iter().map(PathBuf::from).collect())
        .filter(|folders: &Vec<PathBuf>| !folders.is_empty())
        .unwrap_or_else(|| default_folders().into_iter().map(PathBuf::from).collect());

    let mut seen = HashSet::new();
    let mut moved = 0usize;
    let mut freed_bytes = 0u64;
    let mut failed = Vec::new();

    for path in paths {
        let canonical = match fs::canonicalize(&path) {
            Ok(canonical) => canonical,
            Err(error) => {
                failed.push(TrashFailure {
                    path,
                    error: error.to_string(),
                });
                continue;
            }
        };
        let path_string = canonical.to_string_lossy().into_owned();
        let check = match check_cleanup_path(&path_string, &mut seen, &settings) {
            Some(check) => check,
            None => continue,
        };

        match check {
            CleanupCheck::Skip { path, error } => failed.push(TrashFailure { path, error }),
            CleanupCheck::Ready { .. } => {
                if !path_within_roots(&canonical, &roots) {
                    failed.push(TrashFailure {
                        path: path_string,
                        error: "Path is outside the folders scanned by Sweep".to_string(),
                    });
                    continue;
                }

                if !canonical.is_file() {
                    failed.push(TrashFailure {
                        path: path_string,
                        error: "File no longer exists or is not a regular file".to_string(),
                    });
                    continue;
                }

                let size = fs::metadata(&canonical).map(|meta| meta.len()).unwrap_or(0);
                match trash::delete(&canonical) {
                    Ok(()) => {
                        moved += 1;
                        freed_bytes += size;
                    }
                    Err(error) => failed.push(TrashFailure {
                        path: path_string,
                        error: error.to_string(),
                    }),
                }
            }
        }
    }

    if moved > 0 {
        record_history("cleanup", moved, failed.len(), freed_bytes).map_err(|error| {
            format!("Files were moved but history could not be saved: {}", error)
        })?;
    }

    Ok(CleanupResult {
        moved,
        failed,
        freed_bytes,
    })
}

#[tauri::command]
fn get_diagnostics() -> Diagnostics {
    Diagnostics {
        app_name: "Sweep".to_string(),
        app_version: env!("CARGO_PKG_VERSION").to_string(),
        os: std::env::consts::OS.to_string(),
        arch: std::env::consts::ARCH.to_string(),
    }
}

#[tauri::command]
fn notify_review(app: tauri::AppHandle, title: String, body: String) -> Result<(), String> {
    app.notification()
        .builder()
        .title(title)
        .body(body)
        .show()
        .map_err(|error| error.to_string())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .invoke_handler(tauri::generate_handler![
            default_folders,
            get_app_state,
            update_settings,
            complete_onboarding,
            save_preset,
            delete_preset,
            clear_history,
            scan_folders,
            cancel_scan,
            storage_alert,
            get_diagnostics,
            notify_review,
            move_to_trash
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::atomic::AtomicUsize;

    static TEST_COUNTER: AtomicUsize = AtomicUsize::new(0);

    struct TempFolder(PathBuf);

    impl TempFolder {
        fn new() -> Self {
            let index = TEST_COUNTER.fetch_add(1, Ordering::SeqCst);
            let path = std::env::temp_dir().join(format!(
                "sweep-test-{}-{}-{}",
                std::process::id(),
                index,
                unix_seconds(SystemTime::now())
            ));
            fs::create_dir_all(&path).expect("create test folder");
            Self(path)
        }

        fn write(&self, name: &str, contents: &str) -> PathBuf {
            let path = self.0.join(name);
            fs::write(&path, contents).expect("write test file");
            path
        }
    }

    impl Drop for TempFolder {
        fn drop(&mut self) {
            let _ = fs::remove_dir_all(&self.0);
        }
    }

    fn test_file(path: &Path, size: u64) -> ScannedFile {
        ScannedFile {
            path: path.to_string_lossy().into_owned(),
            name: path
                .file_name()
                .map(|name| name.to_string_lossy().into_owned())
                .unwrap_or_default(),
            location: path
                .parent()
                .unwrap_or(path)
                .to_string_lossy()
                .into_owned(),
            size,
            modified_at: 0,
            file_type: "TXT".to_string(),
            categories: Vec::new(),
        }
    }

    #[test]
    fn categorize_uses_configured_rules() {
        let path = Path::new("C:/Users/test/Downloads/Screenshot 2026.png");
        let now = 1_700_000_000i64;
        let modified = now - 10 * 86_400;
        let settings = Settings {
            large_file_mb: 1,
            old_file_days: 1,
            ..Settings::default()
        };

        let categories = categorize(path, 2 * 1024 * 1024, modified, true, now, &settings);
        assert!(categories.iter().any(|category| category == CATEGORY_LARGE));
        assert!(categories.iter().any(|category| category == CATEGORY_OLD));
        assert!(categories.iter().any(|category| category == CATEGORY_SCREENSHOT));

        let strict = Settings {
            large_file_mb: 100,
            ..settings
        };
        let categories = categorize(path, 2 * 1024 * 1024, modified, true, now, &strict);
        assert!(!categories.iter().any(|category| category == CATEGORY_LARGE));
        assert!(categories.iter().any(|category| category == CATEGORY_OLD));
    }

    #[test]
    fn exclusions_and_protected_files_are_skipped() {
        let settings = Settings {
            excluded_folders: vec!["C:/Users/test/Private".to_string()],
            excluded_extensions: vec![".tmp".to_string()],
            protected_paths: vec!["C:/Users/test/Downloads/keep.pdf".to_string()],
            ..Settings::default()
        };

        assert!(is_excluded(
            Path::new("C:/Users/test/Private/nested/file.txt"),
            &settings
        ));
        assert!(is_excluded(
            Path::new("C:/Users/test/Downloads/cache.tmp"),
            &settings
        ));
        assert!(is_excluded(
            Path::new("C:/Users/test/Downloads/keep.pdf"),
            &settings
        ));
        assert!(!is_excluded(
            Path::new("C:/Users/test/Downloads/movie.mp4"),
            &settings
        ));
    }

    #[test]
    fn state_writes_are_atomic_and_corrupt_state_is_backed_up() {
        let folder = TempFolder::new();
        let path = folder.0.join("state.json");
        fs::write(&path, "{ broken json").expect("write corrupt state");

        assert!(read_state_from(&path).is_err());
        assert!(path.with_extension("json.bak").exists());

        write_state_atomically(&path, &AppState::default()).expect("write state");
        assert!(read_state_from(&path).is_ok());
        assert!(!path.with_extension("json.tmp").exists());
    }

    #[test]
    fn protected_paths_cannot_be_bypassed_with_dotdot() {
        let folder = TempFolder::new();
        let sub = folder.0.join("sub");
        fs::create_dir_all(&sub).expect("create sub folder");
        let protected = folder.write("keep.txt", "secret");
        let alias = sub.join("..").join("keep.txt");
        let settings = Settings {
            protected_paths: vec![protected.to_string_lossy().into_owned()],
            ..Settings::default()
        };

        assert!(is_excluded(&alias, &settings));
    }

    #[test]
    fn duplicates_are_grouped_by_content_and_cancel_stops_grouping() {
        let folder = TempFolder::new();
        let first = folder.write("a.txt", "identical bytes");
        let second = folder.write("b.txt", "identical bytes");
        let third = folder.write("c.txt", "different text");
        let size = fs::metadata(&first).unwrap().len();

        let mut records = vec![
            test_file(&second, size),
            test_file(&first, size),
            test_file(&third, size),
        ];
        let mut skipped = 0usize;

        let groups = find_duplicates(&mut records, &mut skipped, &AtomicBool::new(false));
        assert_eq!(groups.len(), 1);
        assert_eq!(groups[0].files.len(), 2);
        assert_eq!(groups[0].recoverable_bytes, size);
        assert_eq!(groups[0].recommended_path, first.to_string_lossy());
        assert!(records
            .iter()
            .filter(|file| file.categories.iter().any(|c| c == CATEGORY_DUPLICATE))
            .count()
            == 2);

        let cancelled = AtomicBool::new(true);
        let groups = find_duplicates(&mut records, &mut skipped, &cancelled);
        assert!(groups.is_empty());
        assert!(!records
            .iter()
            .any(|file| file.categories.iter().any(|c| c == CATEGORY_DUPLICATE)));
    }

    #[test]
    fn hashing_confirms_identical_content() {
        let folder = TempFolder::new();
        let first = folder.write("one.bin", "same content");
        let second = folder.write("two.bin", "same content");
        let third = folder.write("three.bin", "other content");

        let active = AtomicBool::new(false);
        assert_eq!(
            hash_file(&first, &active).unwrap(),
            hash_file(&second, &active).unwrap()
        );
        assert_ne!(
            hash_file(&first, &active).unwrap(),
            hash_file(&third, &active).unwrap()
        );

        let cancelled = AtomicBool::new(true);
        assert!(hash_file(&first, &cancelled).is_err());
    }

    #[test]
    fn trash_scope_rejects_paths_outside_scanned_folders() {
        let folder = TempFolder::new();
        let other = TempFolder::new();
        let inside = folder.write("inside.txt", "payload");
        let outside = other.write("outside.txt", "payload");
        let roots = vec![folder.0.clone()];

        assert!(path_within_roots(&inside, &roots));
        assert!(!path_within_roots(&outside, &roots));
    }

    #[test]
    fn cleanup_validation_skips_protected_missing_and_duplicate_paths() {
        let folder = TempFolder::new();
        let allowed = folder.write("allowed.txt", "payload");
        let protected = folder.write("protected.txt", "payload");
        let allowed_path = allowed.to_string_lossy().into_owned();
        let protected_path = protected.to_string_lossy().into_owned();
        let missing_path = folder.0.join("missing.txt").to_string_lossy().into_owned();
        let settings = Settings {
            protected_paths: vec![protected_path.clone()],
            ..Settings::default()
        };
        let mut seen = HashSet::new();

        assert_eq!(
            check_cleanup_path(&allowed_path, &mut seen, &settings),
            Some(CleanupCheck::Ready {
                path: allowed.clone(),
                size: 7,
            })
        );
        assert!(matches!(
            check_cleanup_path(&protected_path, &mut seen, &settings),
            Some(CleanupCheck::Skip { .. })
        ));
        assert!(matches!(
            check_cleanup_path(&missing_path, &mut seen, &settings),
            Some(CleanupCheck::Skip { .. })
        ));
        assert!(check_cleanup_path(&allowed_path, &mut seen, &settings).is_none());
    }
}
