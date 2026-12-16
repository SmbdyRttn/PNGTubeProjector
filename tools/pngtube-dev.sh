#!/usr/bin/env bash
#
# pngtube-dev.sh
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
Usage: pngtube-dev.sh COMMAND [OPTIONS]

Commands (subcommand, short option, or long option):
  setup, -s, --setup         Build the source distribution and wheel into dist/.
  install, -i, --install     Build and install local source, or install a distribution.
  check, -c, --check         Show installed and available index versions.
  upgrade, -u, --upgrade     Rebuild and reinstall local source or a distribution.
  remove, -r, --remove       Uninstall the package (pip prompts for confirmation).
  run, -x, --run             Start the installed server.

Options:
  -a, --archive PATH         Select a source directory or local distribution.
  -w, --wheel VERSION        Select a local pngtubeprojector-VERSION-py3-none-any.whl.
  -l, --log PATH             Write server logs to PATH (run only).
  -h, --help                 Show this help.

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
    [[ -x "$PYTHON" ]] || fail "Virtual environment not found. Run install first: $VENV"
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

select_command() {
    [[ -z "$mode" ]] || fail "Multiple commands specified: $mode and $1"
    mode="$1"
}

(( $# > 0 )) || { usage; exit 0; }

while (( $# )); do
    case "$1" in
        setup|-s|--setup)       select_command setup; shift ;;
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

[[ -n "$mode" ]] || fail 'A command is required (see --help).'


[[ -z "$archive" || -z "$wheel" ]] || fail 'Specify either --archive or --wheel, not both.'
[[ -z "$archive" || "$mode" == setup || "$mode" == install || "$mode" == upgrade ]] ||
    fail '--archive is only valid with setup, install or upgrade.'
[[ -z "$wheel" || "$mode" == install || "$mode" == upgrade ]] ||
    fail '--wheel is only valid with install or upgrade.'
[[ -z "$log" || "$mode" == run ]] || fail '--log is only valid with run.'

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

