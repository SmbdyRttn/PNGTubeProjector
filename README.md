# EPPL PNGTuber OBS Dual-Window Edition

**Persistence Beta — Phase 2**

A PNGTuber application designed for OBS Studio, featuring a separate control interface and avatar display, activity-specific sprite packs, configurable blinking and actions, and persistent settings.

The dual-window design allows the application to be controlled directly from an OBS browser dock while the avatar is displayed independently through an OBS browser source.

## Features

- Independent control and avatar display windows.
- ZIP sprite pack imports for individual activities.
- Keyboard shortcuts for switching between activities.
- Configurable global blinking and per-activity action settings.
- Direct microphone and OBS WebSocket audio input.
- Automatic OBS WebSocket reconnection while enabled.
- Persistent preferences and imported sprite packs.
- Automatic migration of legacy preferences, with backups.
- No additional Python runtime dependencies.

## Requirements

- Python 3, available on your system's `PATH`.
- OBS Studio for streaming integration.
- Your own compatible PNGTuber sprite ZIP archives. No demonstration artwork is included.

## Getting Started

Extract the entire application archive into a directory of your choice.

On Windows, double-click `Start.bat`, or open a terminal in the application directory and run:

```sh
python server.py
```

Keep the server running while using the application.

### OBS Integration

Configure OBS to use the following local endpoints:

| Interface | URL | Purpose |
| --- | --- | --- |
| Control | <http://127.0.0.1:8765/control> | Manage sprite packs, activities, audio input and settings. |
| Output | <http://127.0.0.1:8765/output> | Display the avatar in your OBS scene. |

1. Add the **Control** URL as a custom browser dock in OBS.
2. Add the **Output** URL as a browser source in your desired scene.
3. Open the control interface and import your sprite packs.
4. Select and manually activate your preferred audio input.

Keep only one control interface open during operation.

## Activities and Sprite Packs

The application provides three default activity states:

| Activity | Keyboard Shortcut |
| --- | --- |
| Chatting | `F1` |
| Gaming | `F2` |
| Eating | `F3` |

On a fresh installation, all activities are empty. Import a sprite ZIP archive into each activity you intend to use. Previously saved packs are retained between sessions.

Blinking settings apply globally, while action settings can be configured independently for each activity. These settings are retained between sessions.

## Audio Input

Two audio input methods are available: direct microphone input and OBS WebSocket audio input.

### Direct Microphone

Select the direct microphone option in the control interface and manually enable microphone access.

### OBS WebSocket

OBS WebSocket allows the application to use audio meter data from an existing OBS input.

1. In OBS, navigate to **Tools → WebSocket Server Settings**.
2. Enable the WebSocket server and confirm its port (the default is `4455`).
3. In the application's control interface, select **OBS WebSocket** as the audio input method.
4. Enter the WebSocket port and password, if required.
5. Connect to OBS and select your microphone input by name.

#### Connection Behaviour

- Connections are restricted to the local loopback interface.
- Automatic reconnection is enabled while the OBS WebSocket connection is active.
- Authentication failures require a manual connection retry.
- Audio input must be manually activated after reloading the application.

#### Audio Meter Limitations

OBS WebSocket supplies channel magnitude data (the first meter component), rather than raw PCM audio. Mouth movement cadence is therefore approximate.

#### Password Storage

The OBS WebSocket password is saved only when you explicitly opt in to saving it. Saved passwords are stored in plain text in `data/preferences.json`.

Protect this file and do not include it in publicly distributed archives or repositories.

## Persistence and Storage

The application retains user preferences and imported sprite packs in the `data/` directory.

Phase 2 separates preference metadata from sprite image storage:

| Path | Contents |
| --- | --- |
| `data/preferences.json` | Saved preferences and references to imported sprite packs. |
| `data/packs/` | Immutable PNG sprite files referenced by preferences. |
| `data/backups/` | Backups created during legacy preference migration. |

### Saving and Backups

- Wait until the control interface reports **Saved on server** before closing the application.
- Back up the entire `data/` directory, not just `preferences.json`.
- Retain the directory structure when moving or restoring an installation.
- Backups and unreferenced sprite packs are intentionally retained.

> **Privacy:** Do not distribute your personal `data/` directory. It may contain private artwork, preferences and saved OBS WebSocket credentials.

### Migration from Phase 1

Legacy preferences containing embedded PNG images are migrated automatically when the server starts.

The original preference JSON is saved under `data/backups/` before being replaced by the Phase 2 format. Sprite images are stored separately under `data/packs/`.

No manual conversion or additional runtime dependencies are required.

### Rolling Back to Phase 1

To restore the legacy preference format for use with a Phase 1 installation:

1. Stop the application server.
2. Back up the current `data/` directory.
3. Locate the original legacy JSON in `data/backups/`.
4. Restore that file as `data/preferences.json`.
5. Start the Phase 1 application.

The restored backup represents the preferences saved before migration, so it will not include subsequent Phase 2 changes.

## Testing

### Runtime and Persistence Regression Tests

From the application directory, run:

```sh
python -m unittest runtime_test persistence_test
```

These tests use temporary storage rather than the installation's personal preferences.

### Legacy Integration Test

The older `integration_test.py` requires Playwright and modifies the installation's preferences. Run it only against a disposable copy of the application.

## Development Status

This release is a **persistence beta**. Phase 2 storage and legacy migration are included, but browser and OBS runtime verification remain outstanding.
