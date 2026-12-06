<div align="center">
  <img src="public/sweep-logo.png" alt="Sweep logo" width="120" />
  <h1>Sweep</h1>
  <p><strong>Find the biggest space-wasters and clean them up safely.</strong></p>
  <p>Windows desktop cleanup · Tauri 2 · Rust · React 19 · TypeScript</p>
  <p>
    <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-black.svg" alt="MIT license" /></a>
    <img src="https://img.shields.io/badge/platform-Windows-black.svg" alt="Windows" />
  </p>
</div>

Sweep scans only the folders you choose, shows you what it found, and moves only the files you select to the Windows Recycle Bin. Nothing is deleted permanently, nothing is cleaned automatically, and no data leaves your machine.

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

## Quick start

Requirements:

- Node.js 22+
- Rust stable
- Tauri desktop prerequisites for Windows
- WebView2 Runtime on Windows

```powershell
git clone https://github.com/tusharui/sweep.git
cd sweep
npm install
npm run tauri dev
```

That opens the real Sweep window. For UI-only work, run `npm run dev` and open `http://localhost:1420` — native dialogs and Recycle Bin operations require `tauri dev`.

## Using the app

1. Open Sweep and read the short walkthrough.
2. Accept the detected Downloads and Desktop folders, or add your own.
3. Choose a preset such as **Quick Cleanup**, or adjust the rules in Settings.
4. Review the candidate list and the "Why was this suggested?" text on each row.
5. Select only what you want to move and confirm. Files go to the Recycle Bin.

## Download

Installers and checksums are published on the [GitHub Releases page](https://github.com/tusharui/sweep/releases). A simple download page is available at [`docs/index.html`](docs/index.html) and is deployed at [tusharui.github.io/sweep](https://tusharui.github.io/sweep/).

Only Windows installers are published in this first release:

- Windows: `.msi` or `.exe` NSIS installer

If Windows shows "Windows protected your PC", choose **More info** then **Run anyway**. The installer is not code-signed; update signatures are still verified inside Sweep.

## Development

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

Tests cover scan rules, duplicate grouping, exclusions and protected files, cancellation-safe grouping, preset rule overrides, reminder timing, duplicate selection defaults, cleanup validation, path canonicalization, atomic state writes, and diagnostic-safe issue links.

## Where your data is stored

Sweep has no backend. All local state is stored per Windows user in:

```text
%APPDATA%\Sweep\state.json
```

That file contains your settings, presets, history, and the last scan result, including local file paths. It is never uploaded. No other user's install can see it.

The theme choice is stored in the app's local browser storage. Uninstalling does not remove `state.json`; delete it manually if you want a clean reset.

## Updates

Open **Help / About** in the header, then **Check for updates**. Sweep checks the signed update manifest from the latest GitHub release and only downloads or installs after you choose **Install**. Windows update artifacts are signed with Tauri's updater key.

## Feedback and diagnostics

Open **Help / About** → **Report an issue** to open a prefilled GitHub issue. You can also use **Copy diagnostics** to share:

- App name and version
- Operating system and architecture
- A problem description you write yourself

Diagnostics never include personal file names or paths.

## Known limitations

- Sweep only looks in folders you add. It is not a full system cleaner.
- Duplicate detection reads file contents, so the first scan of a large folder can take time.
- Reminders are evaluated when Sweep is open; optional desktop notifications are sent at that time. Sweep does not run a background scheduler.
- Only Windows installers are published in this first release.
- Uninstalling does not remove the local `state.json` file in your application data folder.

## Documentation

- [Manual QA checklist](docs/TEST_CHECKLIST.md)
- [Release notes](RELEASE_NOTES.md)
- [Changelog](CHANGELOG.md)
- [Release process](docs/RELEASING.md)
- [Package manager metadata](docs/PACKAGE_MANAGERS.md)
- [Code signing policy](CODE_SIGNING_POLICY.md)
- [Agent setup](AGENTS.md)

## Contributing

Issues and pull requests are welcome. Fork the repo, create a branch, make your change, then run:

```bash
npm run test
npm run test:rust
npm run build
```

Open a PR describing what changed and why. Keep changes focused and include tests for behavior changes.

## License

MIT — see [LICENSE](LICENSE).
