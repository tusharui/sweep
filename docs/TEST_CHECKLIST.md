# Manual QA checklist

Run this checklist before publishing a release. Automated tests cover core logic; this checklist covers real desktop behavior.

## Environments

- [ ] Windows 11: install, run, uninstall, reinstall.
- [ ] macOS (Apple Silicon if available): install, run, uninstall, reinstall.
- [ ] macOS (Intel if available): install, run, uninstall, reinstall.
- [ ] Linux (Ubuntu 24.04 or newer): install, run, uninstall, reinstall.
- [ ] Verify app name is `Sweep` in the window title, installer, and OS app list.

## Scans and performance

- [ ] Fresh install shows the onboarding walkthrough; completing it does not show again.
- [ ] Default folders are Downloads and Desktop.
- [ ] Scan an empty folder: empty state is clear and no files are selected.
- [ ] Scan a folder with no cleanup candidates: “No cleanup candidates found” appears.
- [ ] Scan a large folder (50k+ files): UI stays responsive and progress updates.
- [ ] Confirm progress shows current folder, files checked, bytes scanned, candidates, and skipped files.
- [ ] Cancel a large scan: it stops promptly and shows the cancellation notice.
- [ ] Reopen the app: previous scan summary is restored.
- [ ] Change rules and rescan: results reflect the new thresholds.

## Rules, presets, and exclusions

- [ ] Quick Cleanup scans Downloads and Desktop in one click.
- [ ] Large Files uses 250 MB without changing the global rule.
- [ ] Custom Scan uses the current folders and rules.
- [ ] Save a custom preset, run it, then delete it.
- [ ] Excluded folders and their subfolders never appear in results.
- [ ] Excluded extensions never appear in results.
- [ ] Protected files never appear in results.
- [ ] Verify all list rows show a visible reason for the suggestion.

## Duplicates and cleanup

- [ ] Identical files are grouped; different files with the same name are not grouped.
- [ ] One copy is unselected by default in every duplicate group.
- [ ] Choosing a different copy to keep updates the selection correctly.
- [ ] Confirmation dialog lists the selected files and states Recycle Bin only.
- [ ] Confirm cleanup: selected files appear in the Recycle Bin/Trash and can be restored.
- [ ] Confirm the app reports failures clearly for locked or missing files.
- [ ] Verify no code path permanently deletes a file.

## Permission and error handling

- [ ] Add a folder without permission: error is clear and app remains usable.
- [ ] Scan a folder containing a locked file: it is skipped or reported, not crashed.
- [ ] Remove a folder while a scan is not running: results clear cleanly.
- [ ] Trigger a filesystem error: dismissing the error restores normal use.

## Reminders, alerts, and notifications

- [ ] Set reminder to Off: no reminder banner appears.
- [ ] Set reminder to Weekly/Monthly: due reminder banner appears with a review action.
- [ ] Set storage threshold above current usage: no alert.
- [ ] Set storage threshold below current usage: alert shows Downloads or Desktop by name.
- [ ] Enable desktop notifications: at most one notification per due reminder/alert per app session.
- [ ] Disable desktop notifications: no new notifications.
- [ ] Verify reminder actions only start a review scan; no cleanup happens automatically.

## Updates and release artifacts

- [ ] Help/About → Check for updates reports “up to date” against the current release.
- [ ] With a staged newer release, update check shows the version and notes.
- [ ] Install updates only after explicit confirmation.
- [ ] Windows installer upgrades an existing install without duplicate entries.
- [ ] macOS replaces the existing app cleanly.
- [ ] Linux AppImage/deb replacement works as expected.
- [ ] `latest.json` and `.sig` files are present in the release.
- [ ] SHA256 checksums match downloaded artifacts.

## Accessibility and UX

- [ ] All primary actions are reachable by keyboard alone.
- [ ] Focus rings are visible on every control.
- [ ] Dialogs trap focus, restore focus on close, and can be dismissed with Escape where appropriate.
- [ ] Screen reader announces scan progress, notices, errors, reminders, and cleanup results.
- [ ] Buttons and inputs have accessible names.
- [ ] UI uses white background, black text/borders, and no colors, shadows, gray text, or bold text.

## Diagnostics and feedback

- [ ] Report an issue opens GitHub with app version, OS, and architecture prefilled.
- [ ] Copy diagnostics includes no file names or paths.
- [ ] No analytics or tracking requests are visible in network logs.
