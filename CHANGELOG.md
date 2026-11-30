# Changelog

All notable changes to Sweep are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.0.0] - 2026-11-30

### Added

- Review-first scans for user-selected folders with size, age, installer, screenshot, archive, video, and duplicate categories.
- Exact-content duplicate detection using size grouping plus BLAKE3 hashing, with one copy recommended per group.
- Adjustable scan rules, excluded folders, excluded extensions, and protected files.
- Built-in presets and saved custom presets that pass rule overrides to each scan without changing global settings.
- Weekly and monthly scan reminders, Downloads/Desktop storage alerts, and review banners.
- Optional desktop notifications for reminders and storage alerts, off by default and review-only.
- Cancel-scan support, throttled progress events, current-folder progress, and persisted last-scan results.
- First-run walkthrough, per-candidate explanations, quick access to settings, exclusions, and protected files.
- Keyboard focus management for dialogs, visible focus rings, screen-reader labels, and live status announcements.
- Help/About dialog with “How it works”, category explanations, update check/install, and issue reporting.
- Voluntary diagnostics containing only app version, OS, and architecture.
- Windows x64 releases through GitHub Releases with signed updater artifacts, MSI and NSIS installers, and SHA256 checksums.
- Automated frontend and Rust tests plus a manual QA checklist.

### Changed

- Product name and bundle identifier finalized as `Sweep` and `com.sweep.desktop`.
- App version set to `1.0.0` across frontend, backend, and bundle metadata.
- State is stored locally in `Sweep/state.json` under the platform application data directory.

### Security

- All cleanup operations continue to use the OS trash operation only. There is no permanent delete path.
- No analytics, accounts, cloud sync, ads, paid plans, or automatic cleanup.

[1.0.0]: https://github.com/tusharui/sweep/releases/tag/v1.0.0
