#!/usr/bin/env bash
#
# pngtube.sh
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
Usage: pngtube.sh [COMMAND] [OPTIONS]

Commands (subcommand, short option, or long option):
  install, -i, --install     Install a released package or local distribution.
  check, -c, --check         Show installed and available index versions.
  upgrade, -u, --upgrade     Upgrade the installed package.
  remove, -r, --remove       Uninstall the package (pip prompts for confirmation).
  run, -x, --run             Start the installed server (default).

Options:
  -a, --archive PATH         Install a local wheel or source archive.
  -w, --wheel VERSION        Select a local pngtubeprojector-VERSION-py3-none-any.whl.
  -l, --log PATH             Write server logs to PATH (run only).
  -h, --help                 Show this help.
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
    [[ -x "$PYTHON" ]] || fail "Virtual environment not found. Run install first: $VENV"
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

select_command() {
    [[ -z "$mode" ]] || fail "Multiple commands specified: $mode and $1"
    mode="$1"
}

while (( $# )); do
    case "$1" in
        install|-i|--install)   select_command install; shift ;;
        check|-c|--check)       select_command check; shift ;;
        upgrade|-u|--upgrade)   select_command upgrade; shift ;;
        remove|-r|--remove)     select_command remove; shift ;;
        run|-x|--run)           select_command run; shift ;;
        -a|--archive)         (( $# >= 2 )) && [[ -n "$2" && "$2" != -* ]] || fail 'Missing archive path.'
                              archive="$2"; shift 2 ;;
        -w|--wheel)           (( $# >= 2 )) && [[ -n "$2" && "$2" != -* ]] || fail 'Missing wheel version.'
                              wheel="$2"; shift 2 ;;
        -l|--log)             (( $# >= 2 )) && [[ -n "$2" && "$2" != -* ]] || fail 'Missing log path.'
                              log="$2"; shift 2 ;;
        --archive=*)          archive="${1#*=}"; [[ -n "$archive" ]] || fail 'Missing archive path.'; shift ;;
        --wheel=*)            wheel="${1#*=}"; [[ -n "$wheel" ]] || fail 'Missing wheel version.'; shift ;;
        --log=*)              log="${1#*=}"; [[ -n "$log" ]] || fail 'Missing log path.'; shift ;;
        -h|--help)            usage; exit 0 ;;
        -*)                   fail "Unknown option: $1 (see --help)" ;;
        *)                    fail "Unknown command: $1 (see --help)" ;;
    esac
done

mode="${mode:-run}"


[[ -z "$archive" || -z "$wheel" ]] || fail 'Specify either --archive or --wheel, not both.'
[[ -z "$archive$wheel" || "$mode" == install || "$mode" == upgrade ]] ||
    fail '--archive and --wheel are only valid with install or upgrade.'
[[ -z "$log" || "$mode" == run ]] || fail '--log is only valid with run.'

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
