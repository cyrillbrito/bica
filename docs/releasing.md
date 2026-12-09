# Releasing

A release is a GitHub Release with the signed Mac app and the `bica` server binaries. You start it by hand, it comes out as a draft, and nothing reaches anyone until you publish it.

```mermaid
flowchart TD
  Run["Actions → release → Run workflow (patch, minor, major)"] --> Build["build: bica and Bica.app, no secrets"]
  Build --> Sign["sign: Developer ID, notarization, updater signature"]
  Sign --> Publish["publish: provenance, tag, draft"]
  Publish --> Draft["Draft release vX.Y.Z"]
  Draft -->|"you click Publish"| Latest["latest release"]
  Latest --> App["Mac apps: update offer at launch"]
  Latest --> Script["bica.sh/install downloads bica"]
```

## Cutting one

- Run the `release` workflow from the Actions tab on `main` and pick which part of the version to raise. It counts up from the newest `v*` tag.
- Check the draft, edit its notes, which list the commits since the last tag, and publish it.
- Untick Apple signing to release without the Apple secrets. The app then gets an ad-hoc signature and no notarization, so macOS blocks a downloaded copy until `xattr -dr com.apple.quarantine /Applications/Bica.app` clears it, and the release notes say so. The updater still works, since it checks its own key.

The version lives only in the tag. The workflow writes it into the app and the binary while it builds, so the repo stays at `0.0.0`. A build from source keeps that version and never updates itself, so a release can't replace your own build.

## What a release holds

| File | For |
| --- | --- |
| `Bica-arm64.dmg` | Installing the Mac app |
| `Bica-arm64.app.tar.gz` | The Mac app's updater |
| `latest.json` | What the updater reads: the version, the file, and its signature |
| `bica-linux-x64.tar.gz`, `bica-linux-arm64.tar.gz`, `bica-darwin-arm64.tar.gz` | Running the server without the Mac app |
| `SHA256SUMS` | Checksums of the rest, which the install script checks |

The Mac app is Apple silicon only. The app bundles `bica` inside it and puts nothing on the `PATH`. Windows has no build, since the server relies on a Unix shell and Unix sockets.

## Updates

- The Mac app checks `latest.json` of the latest published release at launch, and from Bica → Check for Updates…. It asks before it installs. It then restarts the server launchd keeps running ([native.md](native.md#mac)), and restarts itself.
- A server installed with `curl -fsSL https://bica.sh/install | sh` updates by running the script again. It puts `bica` in `~/.local/bin`, or in `BICA_INSTALL_DIR`, and starts nothing ([running.md](running.md#the-bica-binary)).

## Security

The workflow follows [GitHub's secure use guide](https://docs.github.com/en/actions/reference/security/secure-use), and [zizmor](https://docs.zizmor.sh) reports nothing on it.

- Each job runs with the least it needs. `build` runs the repo's code and its packages with no secrets. Its one credential is an OIDC token that can only upload source maps to PostHog ([Telemetry](#telemetry)). `sign` holds the signing keys and runs only Apple's tools and the pinned Tauri CLI on the built files. `publish` holds the one token that can write, and runs no build.
- Every action is pinned to a commit, and Dependabot proposes updates a week after they're released. No checkout keeps its credentials, and no job caches.
- `publish` attests the build's provenance, so anyone can check a download came from this workflow with `gh attestation verify <file> --repo cyrillbrito/bica`.
- The secrets live in the `release` environment. Limit it to the `main` branch in Settings → Environments, so a workflow on another branch never sees them.

In the repo's settings, also turn on immutable releases, so a published release's files can't change, and keep the workflow token's default to read-only.

## Secrets

The workflow needs these secrets in the `release` environment. A run without Apple signing needs only `TAURI_SIGNING_PRIVATE_KEY`:

| Secret | What it is |
| --- | --- |
| `APPLE_CERTIFICATE` | The Developer ID Application certificate with its key, as a base64 `.p12` |
| `APPLE_CERTIFICATE_PASSWORD` | The `.p12`'s password |
| `APPLE_SIGNING_IDENTITY` | The certificate's name, such as `Developer ID Application: <name> (<team>)` |
| `APPLE_API_ISSUER`, `APPLE_API_KEY` | An App Store Connect API key's issuer ID and key ID, for notarizing |
| `APPLE_API_KEY_P8` | That key's `.p8` file, as text |
| `TAURI_SIGNING_PRIVATE_KEY` | The updater's private key, from `bunx tauri signer generate` without a password |

The updater's public key is in `packages/native/src-tauri/tauri.conf.json`. Losing the private key means installed apps can't update anymore, so keep a copy outside the machine.

The workflow is `.github/workflows/release.yml`.

## Telemetry

Releases report to PostHog ([telemetry.md](telemetry.md)) when the repo has the Actions variables `POSTHOG_KEY`, the project's public `phc_...` key, and `POSTHOG_HOST`, its ingest host or empty for the EU cloud. A fork without them sends nothing.

The build then uploads the client's source maps with [hog](https://posthog.com/docs/cli), signed in by [OIDC](https://posthog.com/docs/api/oidc), so GitHub stores no PostHog key. It skips the upload until PostHog trusts the repo:

1. Run `hog auth login`, then `hog ci setup --preset branch_push=main --scope error_tracking:write` in the repo.
2. An admin of the PostHog organization approves the request.
3. Add the `host` and `projectId` it prints to `posthog.json`, and commit it.

## Sources

- [opencode's release pipeline](https://deepwiki.com/sst/opencode/9.2-release-pipeline-and-distribution): a manual trigger, release notes from commits, and an install script.
- [Ghostty's release workflow](https://github.com/ghostty-org/ghostty/blob/main/.github/workflows/release-tag.yml): signing in a temporary keychain, then notarizing and stapling the disk image.
- [Baalda's Tauri release](https://github.com/naveedharri/baalda/blob/main/.github/workflows/release.yml) and [Tauri's updater](https://v2.tauri.app/plugin/updater/): `latest.json` on GitHub Releases.
- [Ollama](https://ollama.com/download) and [Rex](https://www.superlogical.com/rex/docs/linux/installation): one Mac app that carries the server, and a script for the server alone on Linux.
