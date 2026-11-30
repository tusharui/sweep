# Sweep 1.0.0

Release date: 2026-11-30

Sweep 1.0.0 is the first public Windows release. It finds cleanup candidates in folders you choose and asks you to review everything before moving files to the Recycle Bin.

## Install

Download the Windows installer from the [latest release](https://github.com/tusharui/sweep/releases/latest).

- `Sweep_1.0.0_x64_en-US.msi`
- `Sweep_1.0.0_x64-setup.exe`

Verify the download with `SHA256SUMS-windows-x64.txt` attached to the release.

## What's new

- One-click Quick Cleanup, Large Files, and Custom Scan presets, plus saved presets.
- Exact-content duplicate groups with one copy recommended to keep.
- Adjustable rules, exclusions, and protected files.
- Cancelable scans with clear progress and restored last-scan results.
- First-run walkthrough and “Why was this suggested?” explanations.
- Weekly/monthly reminders, storage alerts, and optional review-only desktop notifications.
- Help/About screen with updates, issue reporting, and voluntary diagnostics.
- Keyboard focus management, visible focus rings, live status messages, and labeled controls.
- Signed update artifacts through the Tauri updater for Windows.

## Safety

Sweep never permanently deletes files, never cleans automatically, and never touches system or cloud folders. Only files you select are moved, and they go to the Recycle Bin so you can restore them. Diagnostics contain only app version, OS, and architecture — no file names or paths.

## Known limitations

- Sweep only scans folders you add. It is not a full system cleaner.
- First scans of large folders can take time because duplicate detection reads file contents.
- Reminders are evaluated while Sweep is open; Sweep does not run in the background.
- Only Windows installers are published in this first release.
- Uninstalling does not remove the local `state.json` file in your application data folder.

## Feedback

Open **Help / About** → **Report an issue**, or visit the [issue tracker](https://github.com/tusharui/sweep/issues/new).
