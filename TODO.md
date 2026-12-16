# PNGTubeProjector — TODO

Development and release-readiness checklist. Items marked complete represent work already performed or verified; unchecked items remain outstanding.

## Priority 1 — Security and Stability

### OBS WebSocket Password Storage

- [ ] Replace plaintext password persistence with authenticated, reversible encryption or operating-system credential storage.
- [ ] Establish a secure key-management strategy before introducing encryption. Do not hard-code encryption keys or distribute them alongside encrypted credentials.
- [ ] Preserve the existing opt-in behaviour: no password is persisted when Save Password Locally is disabled.
- [ ] Migrate existing plaintext passwords without breaking saved preferences, activities or sprite packs.
- [ ] Review existing migration backups for plaintext credentials and document how to handle them safely.
- [ ] Verify authentication, password changes, disabling password storage, restarts and recovery from unavailable or invalid credentials.
- [ ] Update the password-storage label and documentation only after the implementation is verified.

### Virtual Environment Generation

- [ ] Reproduce the reported automatic `.venv` generation issue using the exact command, working directory, script location and resulting output.
- [ ] Confirm whether the issue concerns installation, setup, upgrade, launching without an environment, or the environment being created beside the script instead of the current working directory.
- [ ] Establish the root cause before changing either script.
- [ ] Verify environment creation for fresh installations on Windows and Linux, including paths containing spaces.
- [ ] Confirm the expected behaviour when an environment already exists, is incomplete or belongs to a different platform.
- [ ] Correct the documented behaviour if it differs from the verified implementation.

## Priority 2 — Tools and Distribution

### Windows PowerShell

- [ ] Execute the corrected release and development scripts locally under Windows PowerShell 5.1.
- [ ] Verify all supported modes, including Setup (DevTools), Install, Check, Upgrade, Remove and Run.
- [ ] Verify wheel selection, explicit archive paths, log file paths, same-version development reinstalls and error handling.
- [ ] Confirm trusted downloaded scripts can be launched under the intended execution policy without unnecessarily weakening system-wide restrictions.

### Bash

- [x] Adopt lowercase subcommands and conventional short/long options.
- [x] Remove PowerShell-style arguments from the Bash interface.
- [x] Verify release and development workflows using local distributions on Linux.
- [ ] Complete local end-user verification of the corrected Bash scripts, including first-time environment creation.
- [ ] Verify macOS compatibility.

### Packaging and Release

- [x] Correct wheel package discovery and inclusion of the required web assets and server configuration.
- [x] Verify the wheel installation on Windows and Linux.
- [x] Confirm the release can start without bundled sprite packs.
- [ ] Verify live package-index installation, version checking and upgrades after publication.
- [ ] Verify a clean wheel and source-distribution build for each subsequent release.
- [ ] Ensure personal preferences, imported sprite packs, backups, credentials, keys and virtual environments are excluded from public distributions and version control.
- [ ] Verify upgrade and rollback behaviour using disposable installations with representative saved data.

## Priority 3 — Browser and OBS Runtime

### Standalone Browser Compatibility

- [x] Firefox.
- [ ] Google Chrome.
- [ ] Microsoft Edge.
- [ ] Opera.
- [ ] Brave.

For each additional browser, verify ZIP imports, activity switching, transparent output, microphone permissions, speech cadence, blinking, manual and automatic actions, persistence, refreshes, and reconnect behaviour.

### OBS Compatibility

- [x] Windows OBS controller dock and browser source.
- [x] Windows OBS WebSocket authentication and microphone integration.
- [x] Extended Windows streaming sessions.
- [ ] Full Linux OBS Studio streaming session.
- [ ] macOS browser and OBS runtime verification.

## Priority 4 — Code and Documentation

- [x] Remove obsolete branding and beta-phase descriptions from the main README.
- [x] Document the release and development command-line tools.
- [ ] Remove remaining obsolete internal naming where justified, preserving compatibility with existing browser storage. Migrate the legacy storage key before retiring it.
- [ ] Make HTTP runtime regression fixtures self-contained, using temporary generated test data rather than requiring personal sprite packs.
- [ ] Run automated regression tests and repeat the established runtime checklist after any functional change.
- [ ] Complete the documentation link in the main README once the tooling guide's repository location is established.
- [ ] Keep documentation and supported commands synchronized with each release.

## Verified Baseline

- [x] Windows wheel installation and application startup.
- [x] Firefox standalone controller and output.
- [x] Activity switching without sprite flashing during the verified sessions.
- [x] Direct microphone input, mouth animation, blinking, manual and automatic actions.
- [x] Persistence across refreshes and server restarts.
- [x] Empty-activity handling and sprite imports.
- [x] OBS integration and extended streaming stability.
- [x] Linux wheel installation, local HTTP runtime and Bash release/development workflows.

## Development Rules

- Preserve the validated baseline.
- Reproduce a reported defect and establish its root cause before modifying source code.
- Apply the smallest justified correction; do not modify unrelated working components.
- Verify the correction and rerun relevant regression tests before declaring a defect resolved.
- Never bundle personal sprite packs, preferences or credentials in a release.
- Do not mark an item complete until its verification has actually passed.
