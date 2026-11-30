# Releasing Sweep

## Prerequisites

- Push access to `https://github.com/tusharui/sweep`.
- Repository secrets:
  - `TAURI_SIGNING_PRIVATE_KEY`: the updater private key content or file path.
  - `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`: the private key password.
- The public key is committed in `src-tauri/tauri.conf.json` under `plugins.updater.pubkey`.
- The private key is never committed. Keep a secure backup; losing it breaks updates for installed users.

## Version bump

1. Update `version` in `package.json`.
2. Update `version` in `src-tauri/Cargo.toml`.
3. Update `version` in `src-tauri/tauri.conf.json`.
4. Add the release entry to `CHANGELOG.md`.
5. Update `RELEASE_NOTES.md`.
6. Run the full verification suite:

```bash
npm test
npm run test:rust
npm run build
cargo check --manifest-path src-tauri/Cargo.toml
```

7. Complete `docs/TEST_CHECKLIST.md` on at least Windows and one other platform.

## Tag and build

```bash
git tag v1.0.0
git push origin v1.0.0
```

The `Release` workflow builds on Windows, macOS, and Linux, runs tests, signs update artifacts, creates a draft GitHub release, attaches installers, `.sig` files, `latest.json`, and per-platform `SHA256SUMS-*.txt` files.

## Publish

1. Open the draft release created by the workflow.
2. Confirm all platform artifacts are present.
3. Confirm `latest.json` points to the correct signed installers.
4. Paste the contents of `RELEASE_NOTES.md` into the release body.
5. Run the release checklist once more against the uploaded installers.
6. Publish the release.

The updater endpoint is:

```text
https://github.com/tusharui/sweep/releases/latest/download/latest.json
```

## Verify the updater

1. Install the previous public version.
2. Open **Help / About** → **Check for updates**.
3. Confirm the new version and notes appear.
4. Install only after explicit confirmation.
5. Confirm the new version launches and restores local state.

## Package managers

Tauri bundle metadata is already set for future winget, Homebrew, and Scoop manifests: `productName`, `publisher`, `category`, `shortDescription`, `longDescription`, `homepage`, and a stable Windows `upgradeCode`. See [PACKAGE_MANAGERS.md](PACKAGE_MANAGERS.md) for manifest outlines.

## Rollback

- Do not delete a published release; installed clients use `latest.json` from the latest release.
- If a release is broken, publish a new patch version with a fix and clear release notes.
- If a signing key is compromised, generate a new keypair, update the public key in a new release, and document the key rotation.
