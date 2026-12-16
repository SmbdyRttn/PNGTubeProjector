#!/usr/bin/env bash
#
# PNGTube-DevTools.sh
#
# Development builds, installation, updates, removal and server execution.
#
# Copyright (c) 2026 SmbdyRttn All rights reserved.
# BSD-1-Clause

set -euo pipefail

PACKAGE='PNGTubeProjector'
ROOT="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)"
VENV="$ROOT/.venv"
PYTHON="$VENV/bin/python"
SOURCE="$ROOT/$PACKAGE"
[[ ! -f "$ROOT/setup.py" ]] || SOURCE="$ROOT"

usage() {
    cat <<'HELP'
Usage: PNGTube-DevTools.sh MODE [OPTIONS]

  Setup      Build the source distribution and wheel into dist/.
  Install    Build and install the local source, or install a distribution.
  Check      Show the installed version and available index versions.
  Upgrade    Rebuild and reinstall the local source, or install a distribution.
  Remove     Uninstall the package (pip prompts for confirmation).
  Run        Start the installed server.

Options:
  -Mode, --mode MODE       Select a mode.
  -Archive, --archive PATH Select a source directory or local distribution.
  -Wheel, --wheel VERSION  Select pngtubeprojector-VERSION-py3-none-any.whl.
  -Log, --log PATH         Write server logs to PATH (Run only).
  -h, --help               Show this help.

The default source is PNGTubeProjector/ beside this script, or the
script's own directory if it contains setup.py.
HELP
}

fail() {
    printf 'Error: %s\n' "$*" >&2
    exit 1
}

ensure_venv() {
    [[ -x "$PYTHON" ]] && return
    [[ ! -e "$VENV" && ! -L "$VENV" ]] ||
        fail "Invalid virtual environment: $VENV. Use a Linux/macOS virtual environment."
    command -v python3 >/dev/null 2>&1 ||
        fail 'Python 3 is required.'
    python3 -m venv "$VENV"
}

require_venv() {
    [[ -x "$PYTHON" ]] || fail "Virtual environment not found. Run Install first: $VENV"
}

resolve_target() {
    local path
    for path in "$1" "$ROOT/$1" "$ROOT/dist/$1" "$SOURCE/dist/$1"; do
        if [[ -d "$path" ]]; then
            (cd -- "$path" && pwd -P)
            return
        elif [[ -f "$path" ]]; then
            printf '%s/%s\n' "$(cd -- "$(dirname -- "$path")" && pwd -P)" "$(basename -- "$path")"
            return
        fi
    done
    fail "Source or archive not found: $1"
}

# Use a fresh build directory so an older wheel in dist/ cannot be selected.
build_source() {
    local source="$1"
    [[ -f "$source/setup.py" ]] || fail "setup.py not found in: $source"

    ensure_venv
    if ! "$PYTHON" -I -c 'import setuptools, wheel' >/dev/null 2>&1; then
        "$PYTHON" -I -m pip install setuptools wheel
    fi

    build_dir="$(mktemp -d)"
    (
        cd -- "$source"
        "$PYTHON" -I setup.py build --build-base "$build_dir/build" \
            sdist --dist-dir "$build_dir" bdist_wheel --dist-dir "$build_dir"
    )

    local wheels=("$build_dir"/*.whl)
    local archives=("$build_dir"/*.tar.gz)
    [[ ${#wheels[@]} -eq 1 && -f "${wheels[0]}" ]] || fail 'Expected one newly built wheel.'
    [[ ${#archives[@]} -eq 1 && -f "${archives[0]}" ]] || fail 'Expected one newly built source archive.'

    mkdir -p -- "$source/dist"
    cp -- "${wheels[0]}" "${archives[0]}" "$source/dist/"
    built_wheel="$source/dist/${wheels[0]##*/}"
    printf 'Distributions saved in %s/dist/\n' "$source"
}

build_dir=''
trap 'if [[ -n "$build_dir" ]]; then rm -rf -- "$build_dir"; fi' EXIT

mode=''
archive=''
wheel=''
log=''

while (( $# )); do
    case "$1" in
        -Mode|--mode)       (( $# >= 2 )) || fail 'Missing mode.';    mode="$2"; shift 2 ;;
        -Archive|--archive) (( $# >= 2 )) || fail 'Missing archive.'; archive="$2"; shift 2 ;;
        -Wheel|--wheel)     (( $# >= 2 )) || fail 'Missing version.'; wheel="$2"; shift 2 ;;
        -Log|--log)         (( $# >= 2 )) || fail 'Missing log path.'; log="$2"; shift 2 ;;
        -h|--help)          usage; exit 0 ;;
        -*)                 fail "Unknown option: $1" ;;
        *)                  [[ -z "$mode" ]] || fail "Unexpected argument: $1"; mode="$1"; shift ;;
    esac
done

[[ -n "$mode" ]] || { usage; exit 0; }
mode="$(printf '%s' "$mode" | tr '[:upper:]' '[:lower:]')"
case "$mode" in
    setup|install|check|upgrade|remove|run) ;;
    *) fail "Unknown mode: $mode (see --help)" ;;
esac

[[ -z "$archive" || -z "$wheel" ]] || fail 'Specify either Archive or Wheel, not both.'
[[ -z "$archive" || "$mode" == setup || "$mode" == install || "$mode" == upgrade ]] ||
    fail 'Archive is only valid with Setup, Install or Upgrade.'
[[ -z "$wheel" || "$mode" == install || "$mode" == upgrade ]] ||
    fail 'Wheel is only valid with Install or Upgrade.'
[[ -z "$log" || "$mode" == run ]] || fail 'Log is only valid with Run.'

case "$mode" in
    setup|install|upgrade)
        target="$SOURCE"
        if [[ -n "$wheel" ]]; then
            archive="pngtubeprojector-$wheel-py3-none-any.whl"
        fi
        if [[ -n "$archive" ]]; then
            target="$(resolve_target "$archive")"
        fi

        if [[ "$mode" == setup ]]; then
            build_source "$target"
        else
            if [[ -d "$target" ]]; then
                build_source "$target"
                target="$built_wheel"
            elif [[ ! -f "$target" ]]; then
                fail "Source or archive not found: $target"
            fi

            ensure_venv
            # A development rebuild can have the same version as the installed wheel.
            "$PYTHON" -I -m pip install --force-reinstall "$target"
        fi
        ;;
    check)
        require_venv
        "$PYTHON" -I -m pip show "$PACKAGE"
        "$PYTHON" -I -m pip index versions "$PACKAGE"
        ;;
    remove)
        require_venv
        "$PYTHON" -I -m pip uninstall "$PACKAGE"
        ;;
    run)
        require_venv
        if [[ -n "$log" ]]; then
            exec "$PYTHON" -I -m "$PACKAGE" -log "$log"
        else
            exec "$PYTHON" -I -m "$PACKAGE"
        fi
        ;;
esac
