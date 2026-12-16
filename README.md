# PNGTubeProjector

PNGTubeProjector is a lightweight, locally hosted PNGTuber application designed for OBS Studio. It provides an interactive controller and a separate, transparent avatar output, allowing streamers to manage their characters from an OBS browser dock while displaying the selected character in an OBS browser source.

The application is written in Python, HTML, CSS and JavaScript. The Python server runs locally and manages sprite storage, preferences and synchronization between the controller and output.

**No artwork or sprite packs are required to start the application.** Import your own sprites when you are ready to use them.

## Features

- Independent controller and transparent avatar output.
- Custom activity states with individual sprite packs and action settings.
- ZIP sprite pack imports supporting four, eight or nine named PNG images.
- Direct microphone input and OBS WebSocket audio integration.
- Volume-based mouth animation with optional cadence-sensitive speech response.
- Configurable automatic blinking and manual or automatic idle actions.
- Keyboard shortcuts for activity switching and manual animation control.
- Persistent preferences, activity settings and imported sprite packs.
- Automatic restoration of saved activities and migration of legacy preferences.
- Release and development scripts for Windows PowerShell and Bash.

## Requirements

- Python 3.8 or later (per package metadata).
- A modern browser with JavaScript, Web Audio, WebSocket and ZIP decompression support.
- OBS Studio for streaming integration (optional for standalone browser use).
- Your own compatible PNGTuber sprite packs to display a character.
- Windows PowerShell 5.1 or later, or Bash, if using the supplied helper scripts.

## Installation and Launch

Use a released Python wheel to install PNGTubeProjector. Keep the release script and wheel in the same directory, or place the wheel in its `dist/` subdirectory.

The examples below use version `0.1.7`; substitute the version of the wheel you have downloaded.

### Windows (PowerShell)

```powershell
.\PNGTube-Tools.ps1 -Mode Install -Wheel 0.1.7
.\PNGTube-Tools.ps1 -Mode Run
```

The release script creates and uses a local `.venv` virtual environment. Running the script without arguments also starts the installed server.

To install a wheel from another location:

```powershell
.\PNGTube-Tools.ps1 -Mode Install -Archive "C:\Path\To\pngtubeprojector-0.1.7-py3-none-any.whl"
```

### Linux (Bash)

```bash
chmod +x pngtube.sh
./pngtube.sh install --wheel 0.1.7
./pngtube.sh run
```

The Bash release script also creates and uses a local `.venv` virtual environment. Your Python installation must support `venv`.

### Manual Installation

If you prefer not to use the supplied tools, create a virtual environment and install the wheel directly.

**Windows:**

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install .\pngtubeprojector-0.1.7-py3-none-any.whl
.\.venv\Scripts\python.exe -I -m PNGTubeProjector
```

**Linux:**

```bash
python3 -m venv .venv
.venv/bin/python -m pip install ./pngtubeprojector-0.1.7-py3-none-any.whl
.venv/bin/python -I -m PNGTubeProjector
```

The server must remain running while the controller and output are in use.

## Release Tools

For the complete command reference and development tooling guide, see [Tools and DevTools documentation](https://github.com/SmbdyRttn/PNGTubeProjector/blob/main/tools/TOOLS.md).

Run the following commands from the directory containing the release script.

| Operation | PowerShell | Bash |
| --- | --- | --- |
| Install a wheel | `-Mode Install -Wheel 0.1.7` | `install --wheel 0.1.7` |
| Check versions | `-Mode Check` | `check` |
| Upgrade | `-Mode Upgrade` | `upgrade` |
| Upgrade from a wheel | `-Mode Upgrade -Wheel 0.1.7` | `upgrade --wheel 0.1.7` |
| Launch | `-Mode Run` | `run` |
| Launch with logging | `-Mode Run -Log server.log` | `run --log server.log` |
| Uninstall | `-Mode Remove` | `remove` |

Bash commands are lowercase and also accept short or long action options (for example, `-i` or `--install`).

Prefix the PowerShell arguments with `.\PNGTube-Tools.ps1`, or the Bash arguments with `./pngtube.sh`. Install without a wheel or archive, Check, and Upgrade without a wheel or archive use the configured Python package index; the package must be available there. Local wheel installation does not require a published package.

Back up your saved data before upgrading or removing an installation. Do not delete the virtual environment if it contains preferences or sprite packs you want to retain.

## Using PNGTubeProjector

The default server listens on `127.0.0.1:8765`.

| Interface | Address | Purpose |
| --- | --- | --- |
| Controller | <http://127.0.0.1:8765/control> | Configure characters, audio, animation and activities. |
| Output | <http://127.0.0.1:8765/output> | Display the current avatar on a transparent background. |

### Standalone Browser

1. Start the server.
2. Open the controller.
3. Select an activity and import a sprite ZIP archive.
4. Open the output using **Open Separate Output**.
5. Select and enable your preferred audio input.

### OBS Studio

1. Start PNGTubeProjector.
2. In OBS, add the controller address as a custom browser dock.
3. Add a **Browser Source** to your scene and set its URL to the output address.
4. Set the browser source width and height to suit your scene.
5. Import a sprite pack in the controller and configure the audio input and animation settings.

Keep one active controller open per server instance. If using the OBS dock, close any standalone controller windows before switching activities. The output is a separate display and does not require microphone access.

Use **End Session** in the controller to save pending preferences and shut down the server. Alternatively, stop the server from its terminal with `Ctrl+C` after confirming preferences have been saved.

## Activity States

A fresh installation starts with three empty activity states:

| Default activity | Shortcut |
| --- | --- |
| Chatting | F1 |
| Gaming | F2 |
| Eating | F3 |

Create additional activities with **Add State**, or remove an existing activity using **Remove Selected State**. The F1–F3 shortcuts select the first three activities in the displayed order.

Each activity can have a different sprite pack and independent automatic action settings. Audio thresholds, cadence settings and blinking settings are global.

An activity without a sprite pack produces a transparent output. Switching to an empty activity does not require a placeholder image.

## Sprite Pack Format

Import sprites as an ordinary ZIP archive containing the following named PNG files.

| Filename | 4-sprite pack | 8-sprite pack | 9-sprite pack |
| --- | :---: | :---: | :---: |
| `idle.png` | Yes | Yes | Yes |
| `blink.png` | Yes | Yes | Yes |
| `talk_a.png` | Yes | Yes | Yes |
| `talk_a_blink.png` | Yes | Yes | Yes |
| `talk_b.png` | — | Yes | Yes |
| `talk_b_blink.png` | — | Yes | Yes |
| `talk_c.png` | — | Yes | Yes |
| `talk_c_blink.png` | — | Yes | Yes |
| `action.png` | — | — | Yes |

A four-sprite pack supports idle, blinking and one speaking expression. Eight-sprite packs add partially open mouth expressions and their blinking counterparts. Nine-sprite packs add an idle action.

All sprites must have the same canvas dimensions. For the best results, use aligned PNG images with transparent backgrounds and consistent character placement. Sprite files can be located inside a ZIP subdirectory, but duplicate recognized sprite names and incomplete expression sets are rejected.

The importer accepts stored or deflated ZIP entries and does not support encrypted ZIP archives. Imported sprites are validated before replacing the activity's existing pack.

## Audio and Animation

### Direct Microphone

Choose **Direct Microphone** in the controller, select an input device, and enable microphone access. Adjust the Talk C, Talk B and Talk A thresholds to suit your speaking volume. Release smoothing reduces abrupt changes between mouth states.

### OBS WebSocket

1. In OBS, open **Tools → WebSocket Server Settings**.
2. Enable the WebSocket server and confirm its port (default: `4455`).
3. In the controller, select **OBS WebSocket**.
4. Enter the port and password if authentication is enabled.
5. Select **Connect OBS audio**, then choose the desired OBS audio source.

The controller connects to the local OBS WebSocket server and uses its input-volume meter events. It automatically attempts to reconnect after a disconnected session; authentication failures require correction and a manual reconnect.

Audio input needs to be enabled again after reloading the controller. Cadence tracking follows short-term audio peaks and dips rather than recognizing phonemes.

### Blinking and Actions

Enable automatic blinking and configure its minimum interval, maximum interval and duration.

When a pack contains `action.png`, enable automatic idle actions or trigger the action manually. Set the minimum and maximum intervals, action duration and whether the action should wait until speaking has stopped.

### Keyboard Shortcuts

With the controller focused:

| Key | Action |
| --- | --- |
| F1–F3 | Select the first three activities. |
| 1–4 | Select closed, slight, half or open mouth. |
| M | Toggle the selected audio input. |
| S | Toggle simulated speech. |
| B | Toggle blinking. |
| A | Trigger the idle action. |
| R | Reset animation and audio. |
| O | Toggle the controller's clean display mode. |
| Escape | Leave clean display mode. |

Manual mouth selection and simulated speech disable live audio input. A four-sprite pack uses its available speaking expression in place of the additional mouth states.

## Preferences and Storage

The server stores application data relative to the installed `PNGTubeProjector` package. When using a wheel, this is inside the virtual environment's `site-packages/PNGTubeProjector/data/` directory.

| Path within the package | Contents |
| --- | --- |
| `data/server.b64` | Server configuration supplied with the application. |
| `data/preferences.json` | Global settings, activity definitions and sprite references. |
| `data/packs/` | Imported sprite images stored by content hash. |
| `data/backups/` | Original preference files preserved during legacy migration. |

Wait for **Saved on server** before closing the controller. Back up the complete `data/` directory before reinstalling, upgrading or moving the environment. Restore preferences and their corresponding sprite directories together.

Legacy preferences that contain embedded PNG images are converted automatically to the binary sprite-storage format when the server starts. The original JSON is retained in `data/backups/`. Unreferenced sprite packs and migration backups are retained until explicitly removed.

### Privacy and Password Storage

The application runs locally. Do not expose its local HTTP service to untrusted networks.

In the validated 0.1.7 implementation, opting in to **Save Password Locally** stores the OBS WebSocket password in plaintext in `data/preferences.json`. Leave this option disabled and allow preferences to save if you do not want the password persisted. Existing preference backups may still contain credentials.

Do not publish your personal preference files, sprite packs or backups in source archives, wheels or repositories.

## Development

The development tools build and install PNGTubeProjector from the local source. They expect either a `PNGTubeProjector/` source directory beside the script or the script to reside in the source directory containing `setup.py`.

### Windows (PowerShell)

```powershell
.\PNGTube-DevTools.ps1 -Mode Setup
.\PNGTube-DevTools.ps1 -Mode Install
.\PNGTube-DevTools.ps1 -Mode Upgrade
.\PNGTube-DevTools.ps1 -Mode Run
```

### Linux (Bash)

```bash
chmod +x pngtube-dev.sh
./pngtube-dev.sh setup
./pngtube-dev.sh install
./pngtube-dev.sh upgrade
./pngtube-dev.sh run
```

- **Setup** builds a wheel and source distribution in the source project's `dist/` directory.
- **Install** builds and installs the local source, or installs a specified distribution.
- **Upgrade** rebuilds and reinstalls the local source, even if the version number has not changed.
- **Check**, **Remove** and **Run** provide the corresponding release operations.

Development and release scripts use a `.venv` beside the script. Keep them in separate directories to isolate development and release installations.

The package version is defined in `VERSION`. For a standard distribution build without the helper scripts, run the following from the source directory in a development environment:

```bash
python -m pip install build
python -m build
```

The wheel includes the Python package, server configuration and controller/output web assets. The source distribution includes the build metadata and source needed to recreate the wheel. Keep personal data out of either distribution.

## Testing and Verification

Windows runtime and wheel installation have been verified, including multiple live streaming sessions. Activity switching, animation, audio integration and persistence remained functional through subsequent controller refinements.

| Verification | Status |
| --- | --- |
| Firefox standalone browser runtime | Verified |
| OBS Studio controller dock and browser source | Verified |
| Activity switching, animation and audio integration | Verified |
| Persistence and empty-activity handling | Verified |
| Extended runtime and live streaming | Verified |
| Windows wheel installation and startup | Verified |
| Linux wheel installation and local HTTP runtime | Verified |
| Linux Bash release and development workflows | Verified against local distributions |
| Chrome, Edge, Opera and Brave | Further testing planned |
| Full Linux OBS streaming and macOS runtime | Not yet verified |

The updated PowerShell helper scripts have been statically reviewed; their complete workflow still requires local execution testing. Live package-index operations also remain to be verified.

The source archive contains `test/persistence_test.py` and `test/runtime_test.py`. The persistence regression uses temporary storage; the HTTP runtime regression requires a disposable source copy with existing valid sprite preferences and corresponding pack files. Do not use personal production data as a test fixture.

Run the standalone persistence regression from the source directory:

```bash
python -m unittest discover -s test -p persistence_test.py
```

When investigating a failure, reproduce it, establish its root cause, apply the smallest justified correction and rerun the affected regression and runtime checks before changing unrelated code.

## License

Copyright (c) 2026 SmbdyRttn. All rights reserved.

Licensed under the BSD 1-Clause License. See [LICENSE](LICENSE) for the applicable terms.

Copyright (c) 2026 SmbdyRttn. All rights reserved.

Licensed under the BSD 1-Clause License. See [LICENSE](LICENSE) for the applicable terms.

