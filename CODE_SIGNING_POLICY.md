# Code signing policy

Free code signing provided by SignPath.io, certificate by SignPath Foundation.

Sweep is an open-source Windows desktop cleanup application distributed free of charge through
GitHub Releases. All release artifacts are built from the public source repository by GitHub
Actions, and each signing request is reviewed and approved manually before release.

## Team roles

- Authors, committers and reviewers: [@tusharui](https://github.com/tusharui)
- Approvers: [@tusharui](https://github.com/tusharui)

## Privacy policy

This program will not transfer any information to other networked systems unless specifically
requested by the user or the person installing or operating it. The optional "Check for updates"
action contacts GitHub only after the user chooses it. Reminders and desktop notifications are
evaluated locally and never send file names or paths.

## Build and signing

- Windows installers are produced by `.github/workflows/release.yml` on GitHub-hosted runners.
- Update artifacts are signed with a Tauri updater key pair; the public key is committed in
  `src-tauri/tauri.conf.json` and the private key is held only in repository secrets.
- Installer code signing through SignPath will be added after project approval. This page will be
  updated to reference the final signing workflow once that is in place.
