#requires -Version 5.1
<#
 # PNGTube-DevTools.ps1
 #
 # Development builds, installation, updates, removal and server execution.
 #
 # Copyright (c) 2026 SmbdyRttn All rights reserved.
 # BSD-1-Clause
 #>
[CmdletBinding()]
param(
    [ValidateSet('Setup', 'Install', 'Check', 'Upgrade', 'Remove', 'Run')]
    [string]$Mode,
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

$Source = Join-Path $Root $PACKAGE
if (Test-Path -LiteralPath (Join-Path $Root 'setup.py') -PathType Leaf) {
    $Source = $Root
}

function Resolve-Target ([string]$Path) {
    $Candidates = @($Path)
    if (-not [System.IO.Path]::IsPathRooted($Path)) {
        $Candidates += (Join-Path $Root $Path)
        $Candidates += (Join-Path (Join-Path $Root 'dist') $Path)
        $Candidates += (Join-Path (Join-Path $Source 'dist') $Path)
    }

    foreach ($Candidate in $Candidates) {
        if (Test-Path -LiteralPath $Candidate) {
            return (Get-Item -LiteralPath $Candidate).FullName
        }
    }
    throw "Source or archive not found: $Path"
}

# Build fresh distributions to avoid reusing stale wheels from dist/.
function Build-Source ([string]$SourceDir) {
    if (-not (Test-Path -LiteralPath (Join-Path $SourceDir 'setup.py') -PathType Leaf)) {
        throw "setup.py not found in: $SourceDir"
    }

    Initialize-Venv | Out-Host
    & $Python -I -c "import importlib.util, sys; sys.exit(0 if all(importlib.util.find_spec(n) for n in ('setuptools', 'wheel')) else 1)"
    if ($LASTEXITCODE -ne 0) {
        Invoke-VenvPython -I -m pip install setuptools wheel | Out-Host
    }

    $BuildDir = Join-Path ([System.IO.Path]::GetTempPath()) ([System.Guid]::NewGuid().ToString('N'))
    New-Item -ItemType Directory -Path $BuildDir | Out-Null
    try {
        Push-Location -LiteralPath $SourceDir
        try {
            $BuildBase = Join-Path $BuildDir 'build'
            Invoke-VenvPython -I setup.py build --build-base $BuildBase sdist --dist-dir $BuildDir bdist_wheel --dist-dir $BuildDir |
                Out-Host
        } finally {
            Pop-Location
        }

        $Wheels = @(Get-ChildItem -LiteralPath $BuildDir -Filter '*.whl' -File)
        $Archives = @(Get-ChildItem -LiteralPath $BuildDir -Filter '*.tar.gz' -File)
        if ($Wheels.Count -ne 1 -or $Archives.Count -ne 1) {
            throw 'Expected one newly built wheel and one source archive.'
        }

        $Dist = Join-Path $SourceDir 'dist'
        New-Item -ItemType Directory -Path $Dist -Force | Out-Null
        Copy-Item -LiteralPath $Wheels[0].FullName -Destination $Dist -Force
        Copy-Item -LiteralPath $Archives[0].FullName -Destination $Dist -Force
        Write-Host "Distributions saved in $Dist"

        return (Join-Path $Dist $Wheels[0].Name)
    } finally {
        Remove-Item -LiteralPath $BuildDir -Recurse -Force
    }
}

if (-not $Mode) {
    Write-Host 'Usage: PNGTube-DevTools.ps1 -Mode Setup|Install|Check|Upgrade|Remove|Run [-Archive PATH] [-Wheel VERSION] [-Log PATH]'
    return
}
if ($Archive -and $Wheel) {
    throw 'Specify either Archive or Wheel, not both.'
}
if ($Archive -and $Mode -notin @('Setup', 'Install', 'Upgrade')) {
    throw 'Archive is only valid with Setup, Install or Upgrade.'
}
if ($Wheel -and $Mode -notin @('Install', 'Upgrade')) {
    throw 'Wheel is only valid with Install or Upgrade.'
}
if ($Log -and $Mode -ne 'Run') {
    throw 'Log is only valid with Run.'
}

switch ($Mode) {
    { $_ -in @('Setup', 'Install', 'Upgrade') } {
        $Target = $Source
        if ($Wheel) {
            $Archive = "pngtubeprojector-${Wheel}-py3-none-any.whl"
        }
        if ($Archive) {
            $Target = Resolve-Target $Archive
        }

        if ($Mode -eq 'Setup') {
            Build-Source $Target | Out-Null
        } else {
            if (Test-Path -LiteralPath $Target -PathType Container) {
                $Target = Build-Source $Target
            } elseif (-not (Test-Path -LiteralPath $Target -PathType Leaf)) {
                throw "Source or archive not found: $Target"
            }

            Initialize-Venv
            # A development build may share the installed version number.
            Invoke-VenvPython -I -m pip install --force-reinstall $Target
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
