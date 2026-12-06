# Agent setup for Sweep

Sweep is a local-only Windows desktop cleanup app. It has no backend, no accounts, and no telemetry.

Stack:

- Frontend: React 19, TypeScript, Vite 8, Tailwind CSS v4
- Backend: Tauri 2, Rust
- Updater: Tauri updater with signed manifests

## Environment

Required on Windows:

- Node.js 22+
- Rust stable
- WebView2 Runtime
- Visual Studio C++ Build Tools with "Desktop development with C++"

## Bootstrap and run

```powershell
npm install
npm run tauri dev
```

This starts Vite on `http://localhost:1420`, compiles Rust, and opens the real Sweep window.

For UI-only work, use `npm run dev` and open `http://localhost:1420`. Native dialogs, Recycle Bin operations, notifications, and updater checks require `npm run tauri dev`.

## Verification

Run all three before finishing a change:

```powershell
npm run test
npm run test:rust
npm run build
```

## Where things live

- `src/App.tsx` — main app state, scan/cleanup flows, view switching
- `src/components/` — UI components
- `src/lib/` — pure helpers and unit tests
- `src/index.css` — theme tokens: `--surface`, `--ink`, `--line`, `--inverse`, `--inverse-ink`, `--scrim`
- `src-tauri/src/lib.rs` — all Rust commands: scanning, hashing, exclusions, trash, persistence
- `src-tauri/tauri.conf.json` — bundle metadata, updater endpoint, public key
- `.github/workflows/release.yml` — Windows release build, signing, uploads

Local state is per Windows user at `%APPDATA%\Sweep\state.json`. It is never uploaded.

## Rules for changes

- Use theme CSS variables. Do not add hardcoded `bg-white`, `text-black`, `border-black`, or `bg-black` classes.
- Do not add code comments.
- Make one logical change per commit with a clear conventional commit message.
- Keep cleanup safety intact: canonicalize paths, re-check file type before trash, and only allow paths from the last scan.
- Never commit private keys, secrets, or local state files. The updater public key in `tauri.conf.json` is safe; the private key is not.
- Add or update tests when behavior changes.

## Common pitfalls

- If `npm run tauri dev` reports a Vite lock on port 1420, stop the stale Vite/node process and rerun.
- `npm run tauri build` is slow because the release profile uses LTO and `codegen-units = 1`; this is expected.
- Release signing requires `TAURI_SIGNING_PRIVATE_KEY` in the environment or GitHub secrets. Without it the build succeeds but updater signatures fail.
- The unsigned installer triggers a Windows SmartScreen warning; users choose "More info" then "Run anyway". This is expected.

## Definition of done

- Frontend tests, Rust tests, and production build all pass
- No new comments
- Changes split into separate logical commits
- README/docs updated if behavior or setup changed
