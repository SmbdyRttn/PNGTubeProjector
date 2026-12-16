#!/usr/bin/env bash
#
# PNGTube-Tools.sh
#
# Release installation, updates, removal and server execution.
#
# Copyright (c) 2026 SmbdyRttn All rights reserved.
# BSD-1-Clause

set -euo pipefail

PACKAGE='PNGTubeProjector'
ROOT="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)"
VENV="$ROOT/.venv"
PYTHON="$VENV/bin/python"

usage() {
    cat <<'HELP'
Usage: pngtube-tools [MODE] [OPTIONS]

  install    Install the released package or a local distribution.
  check      Show the installed version and available index versions.
  upgrade    Upgrade the installed package.
  remove     Uninstall the package (pip prompts for confirmation).
  run        Start the installed server (default).

Options:
  -M, --mode MODE      Select a mode.
  -A, --archive PATH   Install a local wheel or source archive.
  -W, --wheel VERSION  Select pngtubeprojector-VERSION-py3-none-any.whl.
  -L, --log PATH       Write server logs to PATH (Run only).
  -h, --help           Show this help.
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

resolve_archive() {
    local path
    for path in "$1" "$ROOT/$1" "$ROOT/dist/$1"; do
        if [[ -f "$path" ]]; then
            printf '%s/%s\n' "$(cd -- "$(dirname -- "$path")" && pwd -P)" "$(basename -- "$path")"
            return
        fi
    done
    fail "Archive not found: $1"
}

mode=''
archive=''
wheel=''
log=''

while (( $# )); do
    case "$1" in
        -M|--mode)       (( $# >= 2 )) || fail 'Missing mode.';    mode="$2"; shift 2 ;;
        -A|--archive) (( $# >= 2 )) || fail 'Missing archive.'; archive="$2"; shift 2 ;;
        -W|--wheel)     (( $# >= 2 )) || fail 'Missing version.'; wheel="$2"; shift 2 ;;
        -L|--log)         (( $# >= 2 )) || fail 'Missing log path.'; log="$2"; shift 2 ;;
        -h|--help)          usage; exit 0 ;;
        -*)                 fail "Unknown option: $1" ;;
        *)                  [[ -z "$mode" ]] || fail "Unexpected argument: $1"; mode="$1"; shift ;;
    esac
done

mode="$(printf '%s' "${mode:-Run}" | tr '[:upper:]' '[:lower:]')"
case "$mode" in
    install|check|upgrade|remove|run) ;;
    *) fail "Unknown mode: $mode (see --help)" ;;
esac

[[ -z "$archive" || -z "$wheel" ]] || fail 'Specify either Archive or Wheel, not both.'
[[ -z "$archive$wheel" || "$mode" == install || "$mode" == upgrade ]] ||
    fail 'Archive and Wheel are only valid with Install or Upgrade.'
[[ -z "$log" || "$mode" == run ]] || fail 'Log is only valid with Run.'

case "$mode" in
    install|upgrade)
        target="$PACKAGE"
        if [[ -n "$wheel" ]]; then
            archive="pngtubeprojector-$wheel-py3-none-any.whl"
        fi
        if [[ -n "$archive" ]]; then
            target="$(resolve_archive "$archive")"
        fi

        ensure_venv
        if [[ "$mode" == upgrade ]]; then
            "$PYTHON" -I -m pip install --upgrade "$target"
        else
            "$PYTHON" -I -m pip install "$target"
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
