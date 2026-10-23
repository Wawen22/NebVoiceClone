param(
  [string]$Kit
)

$ErrorActionPreference = 'Stop'

# Builds from a Windows copy of the sources: WSL has no Windows Node/Electron toolchain.
$repo = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
$version = (Get-Content -LiteralPath (Join-Path $repo 'package.json') -Raw | ConvertFrom-Json).version
$build = Join-Path $env:LOCALAPPDATA "NEBVoiceConsole\package-$version"
$release = Join-Path $env:LOCALAPPDATA "NEBVoiceConsole\release-$version"
New-Item -ItemType Directory -Path $build -Force | Out-Null
Get-ChildItem -LiteralPath $build -Exclude node_modules | Remove-Item -Recurse -Force

# Sources only: .env.local and personal data never enter the build folder.
@('package.json', 'package-lock.json', 'electron.vite.config.ts', 'electron-builder.yml', 'tsconfig.json',
  'tsconfig.node.json', 'tsconfig.web.json', 'eslint.config.mjs', 'vitest.config.ts') | ForEach-Object {
  Copy-Item -LiteralPath (Join-Path $repo $_) -Destination $build
}
foreach ($folder in @('src', 'scripts', 'browser-extension', 'docs')) {
  Copy-Item -LiteralPath (Join-Path $repo $folder) -Destination (Join-Path $build $folder) -Recurse
}

Push-Location $build
try {
  & npm.cmd ci --no-audit --no-fund
  if ($LASTEXITCODE -ne 0) { throw 'Installazione delle dipendenze non riuscita.' }
  & npm.cmd test
  if ($LASTEXITCODE -ne 0) { throw 'Test non superati.' }
  & npm.cmd run typecheck
  if ($LASTEXITCODE -ne 0) { throw 'Controllo dei tipi non superato.' }
  & npm.cmd run dist:win
  if ($LASTEXITCODE -ne 0) { throw 'Creazione dell''installer non riuscita.' }
  & node.exe (Join-Path $build 'scripts\distribution\smoke-package.mjs') (Join-Path $build 'dist\win-unpacked\NEB Voice Console.exe')
  if ($LASTEXITCODE -ne 0) { throw 'Smoke test del pacchetto non superato.' }
} finally { Pop-Location }

if (Test-Path -LiteralPath $release) { Remove-Item -LiteralPath $release -Recurse -Force }
Copy-Item -LiteralPath (Join-Path $build 'dist') -Destination $release -Recurse
$installer = Join-Path $release "NEB-Voice-Console-Setup-$version.exe"
if ($Kit) {
  New-Item -ItemType Directory -Path $Kit -Force | Out-Null
  Copy-Item -LiteralPath $installer -Destination $Kit -Force
  foreach ($name in @('Esporta-i-miei-dati.cmd', 'Importa-i-miei-dati.cmd', 'Trasferisci-NEB.ps1', 'LEGGIMI.md')) {
    Copy-Item -LiteralPath (Join-Path $release "win-unpacked\resources\$name") -Destination $Kit -Force
  }
}
Write-Host "Installer: $installer"
