#requires -Version 5.1
<#
 # PNGTube-Tools.ps1
 #
 # Release installation, updates, removal and server execution.
 #
 # Copyright (c) 2026 SmbdyRttn All rights reserved.
 # BSD-1-Clause
 #>
[CmdletBinding()]
param(
    [ValidateSet('Install', 'Check', 'Upgrade', 'Remove', 'Run')]
    [string]$Mode = 'Run',
    [string]$Log,
    [string]$Archive,
    [string]$Wheel
)

$ErrorActionPreference = 'Stop'

$PACKAGE = 'PNGTubeProjector'
$Root = $PSScriptRoot
$Venv = Join-Path $Root '.venv'
$Python = Join-Path $Venv 'Scripts\python.exe'

function Test-Venv {
    Test-Path -LiteralPath $Python -PathType Leaf
}

function Initialize-Venv {
    if (Test-Venv) {
        return
    }
    if (Test-Path -LiteralPath $Venv) {
        throw "Invalid virtual environment: $Venv"
    }

    $Launcher = Get-Command py.exe -CommandType Application -ErrorAction SilentlyContinue |
        Select-Object -First 1
    if ($Launcher) {
        & $Launcher.Source -3 -m venv $Venv
    } else {
        $Launcher = Get-Command python3.exe, python.exe -CommandType Application -ErrorAction SilentlyContinue |
            Select-Object -First 1
        if (-not $Launcher) {
            throw 'Python 3 is required.'
        }
        & $Launcher.Source -m venv $Venv
    }

    if ($LASTEXITCODE -ne 0 -or -not (Test-Venv)) {
        throw "Unable to create virtual environment: $Venv"
    }
}

function Require-Venv {
    if (-not (Test-Venv)) {
        throw "Virtual environment not found. Run Install first: $Venv"
    }
}

# Use the virtual environment directly; never activate it or install globally.
function Invoke-VenvPython {
    & $Python @args
    if ($LASTEXITCODE -ne 0) {
        throw "Python exited with code $LASTEXITCODE."
    }
}

function Resolve-Archive ([string]$Path) {
    $Candidates = @($Path)
    if (-not [System.IO.Path]::IsPathRooted($Path)) {
        $Candidates += (Join-Path $Root $Path)
        $Candidates += (Join-Path (Join-Path $Root 'dist') $Path)
    }

    foreach ($Candidate in $Candidates) {
        if (Test-Path -LiteralPath $Candidate -PathType Leaf) {
            return (Get-Item -LiteralPath $Candidate).FullName
        }
    }
    throw "Archive not found: $Path"
}

if ($Archive -and $Wheel) {
    throw 'Specify either Archive or Wheel, not both.'
}
if (($Archive -or $Wheel) -and $Mode -notin @('Install', 'Upgrade')) {
    throw 'Archive and Wheel are only valid with Install or Upgrade.'
}
if ($Log -and $Mode -ne 'Run') {
    throw 'Log is only valid with Run.'
}

switch ($Mode) {
    { $_ -in @('Install', 'Upgrade') } {
        $Target = $PACKAGE
        if ($Wheel) {
            $Archive = "pngtubeprojector-${Wheel}-py3-none-any.whl"
        }
        if ($Archive) {
            $Target = Resolve-Archive $Archive
        }

        Initialize-Venv
        if ($Mode -eq 'Upgrade') {
            Invoke-VenvPython -I -m pip install --upgrade $Target
        } else {
            Invoke-VenvPython -I -m pip install $Target
        }
    }
    'Check' {
        Require-Venv
        Invoke-VenvPython -I -m pip show $PACKAGE
        Invoke-VenvPython -I -m pip index versions $PACKAGE
    }
    'Remove' {
        Require-Venv
        Invoke-VenvPython -I -m pip uninstall $PACKAGE
    }
    'Run' {
        Require-Venv
        if ($Log) {
            Invoke-VenvPython -I -m $PACKAGE -log $Log
        } else {
            Invoke-VenvPython -I -m $PACKAGE
        }
    }
}
