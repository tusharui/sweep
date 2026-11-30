# Sweep 1.0.0

Release date: 2026-11-30

Sweep 1.0.0 is the first public release. It finds cleanup candidates in folders you choose and asks you to review everything before moving files to the Recycle Bin or Trash.

## Install

Download the installer for your platform from the [latest release](https://github.com/tusharui/sweep/releases/latest).

- Windows: `Sweep_1.0.0_x64_en-US.msi` or `Sweep_1.0.0_x64-setup.exe`
- macOS: `Sweep_1.0.0_aarch64.dmg`, `Sweep_1.0.0_x64.dmg`, or the matching `.app.tar.gz`
- Linux: `sweep_1.0.0_amd64.AppImage` or `sweep_1.0.0_amd64.deb`

Verify a download with the `SHA256SUMS-*.txt` file attached to the release.

## What's new

- One-click Quick Cleanup, Large Files, and Custom Scan presets, plus saved presets.
- Exact-content duplicate groups with one copy recommended to keep.
- Adjustable rules, exclusions, and protected files.
- Cancelable scans with clear progress and restored last-scan results.
- First-run walkthrough and “Why was this suggested?” explanations.
- Weekly/monthly reminders, storage alerts, and optional review-only desktop notifications.
- Help/About screen with updates, issue reporting, and voluntary diagnostics.
- Keyboard focus management, visible focus rings, live status messages, and labeled controls.
- Signed in-app updates through the Tauri updater.

## Safety

Sweep never permanently deletes files, never cleans automatically, and never touches system or cloud folders. Only files you select are moved, and they go to the Recycle Bin or Trash so you can restore them. Diagnostics contain only app version, OS, and architecture — no file names or paths.

## Known limitations

- Sweep only scans folders you add. It is not a full system cleaner.
- First scans of large folders can take time because duplicate detection reads file contents.
- Reminders are evaluated while Sweep is open; Sweep does not run in the background.
- Linux requires WebKit2GTK.

## Feedback

Open **Help / About** → **Report an issue**, or visit the [issue tracker](https://github.com/tusharui/sweep/issues/new).
