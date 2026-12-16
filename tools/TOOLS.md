# PNGTubeProjector Tools and DevTools

PNGTubeProjector provides two sets of command-line tools for managing the Python application. The release tools install, update, remove and launch published or locally distributed packages. The development tools additionally build the application from source and reinstall newly built distributions.

Both implementations use a local Python virtual environment and provide equivalent operations on Windows and Bash-based systems.

## Scripts

| Purpose | Windows PowerShell | Bash |
| --- | --- | --- |
| Release management | `PNGTube-Tools.ps1` | `pngtube.sh` |
| Development and building | `PNGTube-DevTools.ps1` | `pngtube-dev.sh` |

Use the release tools when installing a distribution for normal streaming. Use the development tools when modifying the source code, building distributions, testing changes or reinstalling a development build.

## Requirements

- Python 3 installed and available to the shell. The validated PNGTubeProjector 0.1.7 package declares Python 3.8 or later.
- Python's `venv` module and `pip`.
- Windows PowerShell 5.1 or later for the PowerShell scripts.
- Bash for the Bash scripts.
- A writable installation directory.
- For development builds: a PNGTubeProjector source tree containing `setup.py` and the packages `setuptools` and `wheel`. The development tools install these build dependencies into their virtual environment if necessary.

Access to a configured Python package index is required for index-based installation, updates and version checking, or when dependencies must be downloaded. Installing a compatible local wheel does not require the application to be published to an index.

## Directory Layout

### Release Installation

Place the release script beside the downloaded wheel, or place the wheel in a `dist/` subdirectory. For example:

```text
PNGTubeProjector-release/
├── PNGTube-Tools.ps1
├── pngtube.sh
├── dist/
│   └── pngtubeprojector-0.1.7-py3-none-any.whl
└── .venv/                         # Created when first required
```

Only the script appropriate to your operating system is required.

### Development Installation

The development script can be placed beside the source directory:

```text
PNGTubeProjector-dev/
├── PNGTube-DevTools.ps1
├── pngtube-dev.sh
├── .venv/                         # Created when first required
└── PNGTubeProjector/
    ├── setup.py
    ├── pyproject.toml
    ├── VERSION
    ├── dist/                      # Generated distributions
    └── ...                        # Application source
```

It can also be placed directly in the source directory containing `setup.py`. The tools automatically select that directory as the source in this layout.

If your source directory is located elsewhere, specify its path with `-Archive` or `--archive`.

## Preparing the Scripts

### Windows PowerShell

Open PowerShell and navigate to the directory containing the script. Invoke it by its file path:

```powershell
.\PNGTube-Tools.ps1 -Mode Run
```

The first run requires an installed package. Use **Install** first if the virtual environment is new.

If a trusted downloaded script is blocked because Windows marked it as originating from the internet, inspect the file and, if appropriate, remove that mark from the specific script:

```powershell
Unblock-File -Path .\PNGTube-Tools.ps1
Unblock-File -Path .\PNGTube-DevTools.ps1
```

This does not override an organization-managed execution policy or other PowerShell execution restrictions. No global relaxation of the execution policy is required by these tools.

### Bash

Make the scripts executable:

```bash
chmod +x pngtube.sh pngtube-dev.sh
```

Then invoke them directly:

```bash
./pngtube.sh run
./pngtube-dev.sh run
```

Alternatively, invoke a script through Bash without changing its executable bit:

```bash
bash ./pngtube.sh run
```

## Command Reference

### Modes

| PowerShell mode | Bash subcommand / options | Release tools | Development tools |
| --- | --- | --- | --- |
| `Setup` | `setup` / `-s` / `--setup` | Not available | Build the local source distribution and wheel. |
| `Install` | `install` / `-i` / `--install` | Install from the configured package index or a local distribution. | Build and install local source, or install a specified distribution. |
| `Check` | `check` / `-c` / `--check` | Display the installed package and index version information. | Display the installed package and index version information. |
| `Upgrade` | `upgrade` / `-u` / `--upgrade` | Upgrade the package from the index or a local distribution. | Rebuild and reinstall local source, or reinstall a specified distribution. |
| `Remove` | `remove` / `-r` / `--remove` | Uninstall the installed Python package. | Uninstall the installed Python package. |
| `Run` | `run` / `-x` / `--run` | Start the installed application server. | Start the installed application server. |

PowerShell mode names are case-insensitive. Bash uses case-sensitive lowercase subcommands or Unix-style short and long action options. PowerShell-style argument names are not accepted by the Bash scripts.

If no command is supplied, the release tools default to running the application. The development tools display usage information when invoked without arguments.

### Parameters

| PowerShell | Bash | Description |
| --- | --- | --- |
| `-Mode MODE` | Lowercase subcommand or action option (see above) | Select one operation. |
| `-Archive PATH` | `-a PATH`, `--archive PATH` | Select a local distribution or, for DevTools, a source directory. |
| `-Wheel VERSION` | `-w VERSION`, `--wheel VERSION` | Select a local wheel using the specified version. |
| `-Log PATH` | `-l PATH`, `--log PATH` | Write server logs to a file instead of the default console logging. |
| — | `-h`, `--help` | Display Bash usage information. |

Bash also accepts long option values separated by an equals sign, such as `--wheel=0.1.7`. Its action options and subcommands are interchangeable, for example:

```bash
./pngtube.sh install --wheel 0.1.7
./pngtube.sh --install --wheel=0.1.7
./pngtube.sh -i -w 0.1.7
./pngtube-dev.sh -s
```

**Parameter restrictions:**

- Specify only one action.
- `Archive` and `Wheel` (Bash: `--archive` and `--wheel`) are mutually exclusive.
- Release tools accept `Archive` and `Wheel` only with `Install` or `Upgrade`.
- DevTools accepts `Archive` with `Setup`, `Install` and `Upgrade`. For `Setup`, it must identify a source directory containing `setup.py`.
- DevTools accepts `Wheel` only with `Install` or `Upgrade`.
- `Log` is valid only with `Run`.

The `Wheel` parameter generates a filename of the form:

```text
pngtubeprojector-VERSION-py3-none-any.whl
```

For example, `-Wheel 0.1.7` selects `pngtubeprojector-0.1.7-py3-none-any.whl`. This is a local filename selector, not a package-index version constraint. Use `Archive` for an explicit filename or a different wheel tag.

## Release Tools

### Install

Install a downloaded wheel. The version number in these examples is illustrative; use the version of your actual wheel.

**PowerShell:**

```powershell
.\PNGTube-Tools.ps1 -Mode Install -Wheel 0.1.7
```

**Bash:**

```bash
./pngtube.sh install --wheel 0.1.7
```

To install from a specific local file or a source distribution:

```powershell
.\PNGTube-Tools.ps1 -Mode Install -Archive "C:\Downloads\pngtubeprojector-0.1.7-py3-none-any.whl"
.\PNGTube-Tools.ps1 -Mode Install -Archive ".\dist\pngtubeprojector-0.1.7.tar.gz"
```

```bash
./pngtube.sh install --archive "$HOME/Downloads/pngtubeprojector-0.1.7-py3-none-any.whl"
./pngtube.sh install --archive ./dist/pngtubeprojector-0.1.7.tar.gz
```

A source distribution may require build dependencies and a package index to complete the installation. A wheel is preferable for a normal release installation.

Without a wheel or archive argument, the release tool installs the package named `PNGTubeProjector` from the configured Python package index:

```powershell
.\PNGTube-Tools.ps1 -Mode Install
```

```bash
./pngtube.sh install
```

This requires the package to be available through that index. The tools do not download packages directly from GitHub releases.

### Check

```powershell
.\PNGTube-Tools.ps1 -Mode Check
```

```bash
./pngtube.sh check
```

Check displays the installed version and package metadata, then queries the configured index for available versions. It does not modify the installation or inspect all local wheels in `dist/`.

An index query can fail if the package is unpublished, the configured index is unreachable or pip does not support `pip index versions`. A failed query is not evidence that the application is up to date.

### Upgrade

Upgrade from the configured index:

```powershell
.\PNGTube-Tools.ps1 -Mode Upgrade
```

```bash
./pngtube.sh upgrade
```

Upgrade from a local wheel using its actual version:

```powershell
.\PNGTube-Tools.ps1 -Mode Upgrade -Wheel 0.1.7
```

```bash
./pngtube.sh upgrade --wheel 0.1.7
```

The release tools use pip's `--upgrade` option. They do not force reinstallation of an already installed wheel with the same version number. For repeated installs of same-version development builds, use DevTools.

Stop the running application and back up your data before upgrading. Run the controller and output after the upgrade to verify the installation.

### Run

```powershell
.\PNGTube-Tools.ps1 -Mode Run
```

```bash
./pngtube.sh run
```

The release script can also be started without parameters:

```powershell
.\PNGTube-Tools.ps1
```

```bash
./pngtube.sh
```

With the default server configuration, the application is available at:

- Controller: <http://127.0.0.1:8765/control>
- Output: <http://127.0.0.1:8765/output>

The server runs in the foreground. Keep the terminal open while using the application. Use **End Session** from the controller to save pending preferences and shut down, or use `Ctrl+C` after confirming preferences have been saved.

Run with a log file:

```powershell
.\PNGTube-Tools.ps1 -Mode Run -Log ".\server.log"
```

```bash
./pngtube.sh run --log ./server.log
```

A relative log path is resolved from the working directory where the script is invoked, not necessarily the script directory. The parent directory of the log must already exist.

### Remove

```powershell
.\PNGTube-Tools.ps1 -Mode Remove
```

```bash
./pngtube.sh remove
```

Remove invokes pip's uninstall operation and prompts for confirmation. It does not delete the virtual environment itself or intentionally purge user-generated preferences and sprite packs. Back up personal data first; do not rely on package uninstallation as a backup mechanism.

## Development Tools

### Setup

Build the source distribution and wheel:

```powershell
.\PNGTube-DevTools.ps1 -Mode Setup
```

```bash
./pngtube-dev.sh setup
```

Select a different source directory:

```powershell
.\PNGTube-DevTools.ps1 -Mode Setup -Archive "C:\Projects\PNGTubeProjector"
```

```bash
./pngtube-dev.sh setup --archive "$HOME/projects/PNGTubeProjector"
```

Setup builds the source using its existing setuptools configuration, equivalent to invoking the `setup.py` build, source-distribution and wheel commands. It uses a fresh temporary build directory and expects one new wheel and one new `.tar.gz` source distribution. Successful distributions are copied into the selected source directory's `dist/` subdirectory. Temporary build files are removed afterward.

The version is taken from the source project's packaging configuration (`VERSION` in PNGTubeProjector). Older distributions in `dist/` are not automatically deleted; a newly built distribution with the same filename replaces that file.

Setup itself does not install the built PNGTubeProjector package. Use Install for that.

### Install

Build and install the current local source:

```powershell
.\PNGTube-DevTools.ps1 -Mode Install
```

```bash
./pngtube-dev.sh install
```

This performs a fresh distribution build and installs the resulting wheel. It is not an editable installation: subsequent source modifications do not automatically appear in the installed application.

Install from another source directory or an existing wheel:

```powershell
.\PNGTube-DevTools.ps1 -Mode Install -Archive "C:\Projects\PNGTubeProjector"
.\PNGTube-DevTools.ps1 -Mode Install -Wheel 0.1.7
```

```bash
./pngtube-dev.sh install --archive "$HOME/projects/PNGTubeProjector"
./pngtube-dev.sh install --wheel 0.1.7
```

When a local distribution is selected, DevTools installs that distribution without first rebuilding a checkout.

### Upgrade

After modifying the application source, rebuild and reinstall it:

```powershell
.\PNGTube-DevTools.ps1 -Mode Upgrade
```

```bash
./pngtube-dev.sh upgrade
```

DevTools uses pip's `--force-reinstall` option for Install and Upgrade. This is intentional: a development build can contain changes without having a new version number.

Unlike the release tools, DevTools defaults to the local source tree rather than a published package. Selecting an explicit wheel or distribution with Upgrade reinstalls that distribution.

### Check

```powershell
.\PNGTube-DevTools.ps1 -Mode Check
```

```bash
./pngtube-dev.sh check
```

As with the release tools, Check reports installed-package metadata and package-index version information. It does not compare the local source tree with the installed wheel.

### Run

```powershell
.\PNGTube-DevTools.ps1 -Mode Run
.\PNGTube-DevTools.ps1 -Mode Run -Log ".\development.log"
```

```bash
./pngtube-dev.sh run
./pngtube-dev.sh run --log ./development.log
```

Run launches the installed package, not the source checkout. Use Install or Upgrade before Run to test modifications.

### Remove

```powershell
.\PNGTube-DevTools.ps1 -Mode Remove
```

```bash
./pngtube-dev.sh remove
```

Remove uninstalls the development environment's application package through pip. It does not delete the source checkout, built distributions or entire virtual environment.

## Archive and Source Resolution

Absolute paths can be supplied directly. For relative paths and filenames, the tools search the following locations in order:

1. The path as supplied, relative to the current working directory.
2. The directory containing the script.
3. The script directory's `dist/` subdirectory.
4. The default source directory's `dist/` subdirectory (DevTools only).

When more than one file matches, the first match is used. Specify an absolute path when selecting between different builds with the same filename.

A release archive must be a local file. For development Setup, the resolved path must be a directory containing `setup.py`. DevTools Install and Upgrade accept either a source directory or a local distribution file.

## Virtual Environments

The scripts manage a Python virtual environment named `.venv` beside the script.

| Platform | Python executable used by the tools |
| --- | --- |
| Windows | `.venv\Scripts\python.exe` |
| Bash/Linux | `.venv/bin/python` |

Setup (DevTools), Install and Upgrade create the environment if it does not already exist. Check, Remove and Run require an existing environment.

On Windows, the tools first look for the Python launcher (`py.exe`) and otherwise look for `python3.exe` or `python.exe`. On Bash, they use `python3` to create the environment.

All package installation and server execution is performed through the selected environment's Python interpreter. There is no need to activate the environment, and the tools do not intentionally install packages into the system Python installation.

The server is invoked using Python's isolated mode:

```text
python -I -m PNGTubeProjector
```

This prevents the current working directory or a modified `PYTHONPATH` from silently substituting a source checkout for the installed package.

### Keeping Release and Development Separate

Scripts located in the same directory share that directory's `.venv`. This is convenient for a single installation but means that a development reinstall can replace the release installed there.

For normal streaming, use a separate release directory and development directory, each with its own virtual environment and local data.

Do not share a virtual environment between Windows and WSL/Linux. An environment created for one platform does not contain the expected Python executable layout for the other platform.

## Preferences, Upgrades and Backups

PNGTubeProjector stores its runtime data inside the installed package's `data/` directory. With a wheel installation, locate the package using:

```powershell
.\.venv\Scripts\python.exe -I -c "import PNGTubeProjector; from pathlib import Path; print(Path(PNGTubeProjector.__file__).parent / 'data')"
```

```bash
.venv/bin/python -I -c "import PNGTubeProjector; from pathlib import Path; print(Path(PNGTubeProjector.__file__).parent / 'data')"
```

Protect your preferences, sprite packs and migration backups. An upgrade normally leaves untracked runtime files in place, but deleting or recreating the virtual environment can remove the entire installed package and its data.

Before an upgrade, uninstall or environment rebuild:

1. Wait until the controller confirms preferences have been saved.
2. Stop the server.
3. Copy the installed package's complete `data/` directory to a separate backup location.
4. Perform the intended operation.
5. Start the application and verify your activities, sprites and settings.

When restoring data, retain the directory structure and verify that the preference references point to the matching sprite packs. Review the server configuration if the new version changes its format or defaults.

Personal preferences and backups may contain saved OBS credentials; do not include them in public release archives.

## Optional Command Aliases

If you use the same installation regularly, you can add aliases to your shell profile.

### PowerShell

Add the actual absolute paths to your PowerShell profile:

```powershell
Set-Alias pngtube 'C:\Path\To\Release\PNGTube-Tools.ps1'
Set-Alias pngtube-dev 'C:\Path\To\Development\PNGTube-DevTools.ps1'
```

Then invoke:

```powershell
pngtube -Mode Run
pngtube-dev -Mode Upgrade
```

### Bash

Add aliases using the actual script locations to your shell's startup file:

```bash
alias pngtube='"$HOME/PNGTubeProjector-release/pngtube.sh"'
alias pngtube-dev='"$HOME/PNGTubeProjector-dev/pngtube-dev.sh"'
```

After reloading the profile, use:

```bash
pngtube run
pngtube-dev upgrade
```

Aliases are optional; the scripts work directly without modifying your profile.

## Troubleshooting

| Problem | What to check |
| --- | --- |
| Python is not found | Confirm Python is installed and available on the shell's path. |
| Virtual environment not found | Run Install first. Check, Remove and Run do not create the environment. |
| Invalid virtual environment | Inspect the existing environment and back up its data before recovering it. Verify it was created for the correct operating system. |
| Wheel or archive not found | Check the filename, version and search locations; supply the exact absolute path if necessary. |
| Package index reports no matching distribution | Use a valid local wheel, or verify that the package is published to the configured index. |
| Setup cannot find `setup.py` | Check the source directory layout or specify the correct source path using Archive. |
| Build tools cannot be installed | Verify pip and access to the configured package index or local dependency repository. |
| Source changes are not visible at runtime | Stop the server and run DevTools Upgrade before launching again. |
| Server port is already in use | Check whether another server instance is running. Stop the existing instance or review the configured listening port. |
| Existing sprite packs are missing | Check the installed package's data directory, virtual environment and any previous backups. Do not replace or delete data before determining the cause. |
| Log file cannot be opened | Verify the destination directory exists and is writable. |

The scripts stop when a command fails rather than continuing an installation or build after an unsuccessful operation. Review the actual error before making changes. Reproduce problems, establish the root cause, apply the smallest justified correction, and verify the affected workflow.

## Verification Status

The Bash release and development workflows were tested on Linux against the validated 0.1.7 wheel and a local package repository. Tests covered environment creation, wheel installation, fresh builds, package upgrades, same-version development reinstalls, server startup and shutdown, logging, preference retention, removal, paths containing spaces and invalid arguments.

The Windows wheel installation and application runtime were verified by the developer. The corrected PowerShell helper scripts were statically reviewed; complete execution testing on Windows remains outstanding. Live package-index operations and macOS script execution have not been verified.

## License

Copyright (c) 2026 SmbdyRttn. All rights reserved.

The tools are distributed under the BSD 1-Clause License. Refer to the project's LICENSE file.
