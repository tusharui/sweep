# Sweep

Sweep is a desktop cleanup app that finds candidates in the folders you choose, then asks you to review everything before moving anything to the Windows Recycle Bin.

Sweep does not permanently delete files, clean system folders, sync to the cloud, track you, or clean up automatically.

## What it does

- Scans folders you add, such as Downloads and Desktop.
- Finds exact-content duplicates by hashing file contents, not just names.
- Groups candidates by why they matched: large files, large videos, old downloads, old screenshots, unused archives, installers, and duplicates.
- Lets you change size and age rules, exclude folders and file types, and protect individual files.
- Offers one-click presets: Quick Cleanup, Large Files, Custom Scan, and presets you save yourself.
- Remembers the last scan summary so previous results are visible when you reopen Sweep.
- Shows clear progress and lets you cancel a running scan.
- Suggests keeping one copy in every duplicate group by default.

## Safety model

1. You choose the folders. Sweep never scans system, app, or cloud folders by default.
2. You review every candidate. There is no automatic cleanup.
3. You choose what to move. Only selected files are passed to the trash operation.
4. Files go to the Recycle Bin, never permanent deletion.
5. Excluded folders, excluded extensions, and protected files are skipped by scans and cleanup.
6. Reminders and optional desktop notifications only ask you to review. They never delete files.
7. No analytics, accounts, ads, paid plans, or cloud sync.

## Download

Installers and checksums are published on the [GitHub Releases page](https://github.com/tusharui/sweep/releases).

- Windows: `.msi` or `.exe` NSIS installer

Only Windows installers are published in this first release.

A simple download page is available at [`docs/index.html`](docs/index.html).

## First run

1. Open Sweep and read the short walkthrough.
2. Accept the detected Downloads and Desktop folders, or add your own.
3. Choose a preset such as **Quick Cleanup**, or adjust the rules in Settings.
4. Review the candidate list and the “Why was this suggested?” text on each row.
5. Select only what you want to move and confirm. Files go to the Recycle Bin.

## Reminders and notifications

In Settings you can enable:

- A weekly or monthly scan reminder shown in Sweep when it is time for another review.
- A storage alert when Downloads or Desktop grows beyond a threshold you choose.
- Optional desktop notifications for those review reminders.

Desktop notifications are off by default. They contain no file names or paths and never trigger cleanup.

## Updates

Open **Help / About** in the header, then **Check for updates**. Sweep checks the signed update manifest from the latest GitHub release and only downloads or installs after you choose **Install**. Windows update artifacts are signed with Tauri's updater key.

## Feedback and diagnostics

Open **Help / About** → **Report an issue** to open a prefilled GitHub issue. You can also use **Copy diagnostics** to share:

- App name and version
- Operating system and architecture
- A problem description you write yourself

Diagnostics never include personal file names or paths.

## Development

Requirements:

- Node.js 22+
- Rust stable
- Tauri desktop prerequisites for Windows
- WebView2 on Windows

Common commands:

```bash
npm install
npm run dev
npm run test
npm run test:rust
npm run build
npm run tauri dev
npm run tauri build
```

Tests cover scan rules, duplicate grouping, exclusions and protected files, cancellation-safe grouping, preset rule overrides, reminder timing, duplicate selection defaults, cleanup validation, and diagnostic-safe issue links.

More documentation:

- [Manual QA checklist](docs/TEST_CHECKLIST.md)
- [Release notes](RELEASE_NOTES.md)
- [Changelog](CHANGELOG.md)
- [Release process](docs/RELEASING.md)
- [Package manager metadata](docs/PACKAGE_MANAGERS.md)

## Known limitations

- Sweep only looks in folders you add. It is not a full system cleaner.
- Duplicate detection reads file contents, so the first scan of a large folder can take time.
- Reminders are evaluated when Sweep is open; optional desktop notifications are sent at that time. Sweep does not run a background scheduler.
- Only Windows installers are published in this first release.
- Uninstalling does not remove the local `state.json` file in your application data folder.

## License

MIT — see [LICENSE](LICENSE).

[Code signing policy](CODE_SIGNING_POLICY.md) describes how release artifacts are signed.
