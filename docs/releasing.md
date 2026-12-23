# Releasing

A release is a GitHub Release with the signed Mac app and the `bica` server binaries. You start it by hand, it comes out as a draft, and nothing reaches anyone until you publish it.

## Making one

1. Run the `release` workflow from the Actions tab on `main`, and pick which part of the version to raise.
2. Check the draft and edit its notes, which list the commits since the last release.
3. Publish it.

Untick Apple signing to release without the Apple secrets. macOS then blocks the downloaded app until `xattr -dr com.apple.quarantine /Applications/Bica.app` clears it, and the release notes say so.

The version lives only in the git tag, and the repo stays at `0.0.0`. A build from source never updates itself, so a release can't replace your own build.

## What it holds

- `Bica-arm64.dmg` installs the Mac app, for Apple silicon only.
- `Bica-arm64.app.tar.gz` and `latest.json` are for the app's updater.
- `bica-<system>.tar.gz` is the server alone, for Linux and Apple silicon Macs. There is no Windows build, since the server relies on Unix shells and sockets.
- `SHA256SUMS` has the checksums, which the install script checks.

## Updates

The Mac app looks for a new release at launch and from its menu. It asks before installing, then restarts itself and its background server. A server installed with the script updates by running the script again ([running.md](./running.md#the-bica-binary)).

## Security

The workflow follows [GitHub's secure use guide](https://docs.github.com/en/actions/reference/security/secure-use). Its three jobs keep secrets away from the repo's code:

- `build` runs the repo's code and has no secrets, only a token that can upload source maps.
- `sign` has the signing keys, and runs only Apple's tools and the pinned Tauri CLI.
- `publish` has the one token that can write, and builds nothing.

Without Apple signing, `build` signs the app ad hoc, which needs no secret, and makes the release files. `sign` then runs on Linux and only signs the update, so the release waits for one Mac runner instead of two.

Every action is pinned to a commit. `gh attestation verify <file> --repo cyrillbrito/bica` checks that a download came from this workflow.

Keep three settings on the repo: the `release` environment limited to `main`, immutable releases on, and the workflow token read-only by default.

## Secrets

These live in the `release` environment. Without Apple signing, only the last one is needed.

| Secret | What it is |
| --- | --- |
| `APPLE_CERTIFICATE` | The Developer ID Application certificate with its key, as a base64 `.p12` |
| `APPLE_CERTIFICATE_PASSWORD` | The `.p12`'s password |
| `APPLE_SIGNING_IDENTITY` | The certificate's name, such as `Developer ID Application: <name> (<team>)` |
| `APPLE_API_ISSUER`, `APPLE_API_KEY` | An App Store Connect API key's issuer ID and key ID, for notarizing |
| `APPLE_API_KEY_P8` | That key's `.p8` file, as text |
| `TAURI_SIGNING_PRIVATE_KEY` | The updater's private key, from `bunx tauri signer generate` without a password |

Keep a copy of the updater's private key off the machine. If it's lost, installed apps can't update anymore. Its public half is in `packages/native/src-tauri/tauri.conf.json`.

## Telemetry

Releases report to PostHog ([telemetry.md](telemetry.md)) when the repo has the Actions variables `POSTHOG_KEY` (the public `phc_...` key) and `POSTHOG_HOST` (empty for the EU cloud). A fork without them sends nothing.

The build uploads the client's source maps with [hog](https://posthog.com/docs/cli), signed in by [OIDC](https://posthog.com/docs/api/oidc), so GitHub stores no PostHog key. It skips the upload until PostHog trusts the repo:

1. Run `hog auth login`, then `hog ci setup --preset branch_push=main --scope error_tracking:write` in the repo.
2. An admin of the PostHog organization approves the request.
3. Add the `host` and `projectId` it prints to `posthog.json`, and commit it.

## Sources

- [Ghostty's release workflow](https://github.com/ghostty-org/ghostty/blob/main/.github/workflows/release-tag.yml): signing in a temporary keychain, then notarizing the disk image.
- [Baalda's Tauri release](https://github.com/naveedharri/baalda/blob/main/.github/workflows/release.yml) and [Tauri's updater](https://v2.tauri.app/plugin/updater/): `latest.json` on GitHub Releases.
- [Ollama](https://ollama.com/download): one Mac app that carries the server, and a script for the server alone.
