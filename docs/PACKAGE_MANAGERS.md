# Package manager metadata

Sweep is distributed through GitHub Releases first. The following metadata is kept release-ready so manifests can be added later without changing the app.

## Stable identifiers

| Field | Value |
| --- | --- |
| Product name | Sweep |
| App identifier | `com.sweep.desktop` |
| Publisher | Sweep |
| Homepage | `https://github.com/tusharui/sweep` |
| Releases | `https://github.com/tusharui/sweep/releases` |
| Description | Safe, review-first cleanup for folders you choose |
| Windows upgrade code | `5E6DC230-9635-4E78-BA2B-4B15FE2FAA52` |

## winget (future)

Manifest ID: `tusharui.Sweep`

Fields to use when creating the manifest:

```yaml
Id: tusharui.Sweep
Name: Sweep
Publisher: Sweep
ShortDescription: Safe, review-first cleanup for folders you choose
Homepage: https://github.com/tusharui/sweep
License: See repository
Copyright: Copyright © 2026 Sweep
ProductCodes:
  - 5E6DC230-9635-4E78-BA2B-4B15FE2FAA52
```

Installer URLs and SHA256 hashes come from the matching GitHub release `.msi` asset and `SHA256SUMS-windows-latest.txt`.

## Homebrew Cask (future)

Cask token: `sweep`

```ruby
cask "sweep" do
  version "1.0.0"
  sha256 "REPLACE_WITH_DMG_SHA256"

  url "https://github.com/tusharui/sweep/releases/download/v#{version}/Sweep_#{version}_aarch64.dmg"
  name "Sweep"
  desc "Safe, review-first cleanup for folders you choose"
  homepage "https://github.com/tusharui/sweep"

  app "Sweep.app"
end
```

Add an Intel branch or `on_arch` condition when both macOS artifacts are published.

## Scoop (future)

Bucket manifest name: `sweep.json`

```json
{
  "version": "1.0.0",
  "architecture": {
    "64bit": {
      "url": "https://github.com/tusharui/sweep/releases/download/v1.0.0/Sweep_1.0.0_x64-setup.exe",
      "hash": "REPLACE_WITH_EXE_SHA256"
    }
  },
  "homepage": "https://github.com/tusharui/sweep",
  "description": "Safe, review-first cleanup for folders you choose"
}
```

Only add manifests after at least one stable release has passed the manual QA checklist.
