param(
  [Parameter(Mandatory = $true)][ValidateSet('Esporta', 'Importa')][string]$Azione,
  [Parameter(Mandatory = $true)][string]$Archivio,
  [string]$Eseguibile,
  [string]$EnvFile
)
$ErrorActionPreference = 'Stop'

# Runs with the caller's Windows account so DPAPI can decrypt/re-encrypt locally.
if (-not $Eseguibile) {
  $candidates = @(
    (Join-Path (Split-Path $PSScriptRoot -Parent) 'NEB Voice Console.exe'),
    (Join-Path $env:LOCALAPPDATA 'Programs\NEB Voice Console\NEB Voice Console.exe'),
    (Join-Path $env:LOCALAPPDATA 'Programs\neb-voice-console\NEB Voice Console.exe')
  )
  $Eseguibile = $candidates | Where-Object { Test-Path -LiteralPath $_ } | Select-Object -First 1
}
if (-not $Eseguibile -or -not (Test-Path -LiteralPath $Eseguibile)) { throw 'Installa NEB oppure specifica -Eseguibile con il percorso completo di NEB Voice Console.exe.' }
$archivePath = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($Archivio)
if ($Azione -eq 'Importa') {
  if (-not (Test-Path -LiteralPath $archivePath -PathType Leaf)) { throw 'Backup non trovato.' }
  Write-Host 'Il ripristino sostituisce i dati locali di NEB. Una copia precedente viene conservata automaticamente.'
  if ((Read-Host 'Scrivi RIPRISTINA per continuare') -cne 'RIPRISTINA') { throw 'Ripristino annullato.' }
} elseif (Test-Path -LiteralPath $archivePath) { throw 'Il file esiste gia. Scegli un nome diverso.' }

$secret = Read-Host 'Password del backup (almeno 12 caratteri)' -AsSecureString
$pointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secret)
$child = $null
try {
  $password = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($pointer)
  if ($password.Length -lt 12 -or $password.Length -gt 1024) { throw 'La password deve contenere da 12 a 1024 caratteri.' }
  if ($Azione -eq 'Esporta') {
    $confirmation = Read-Host 'Ripeti la password' -AsSecureString
    $confirmPointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($confirmation)
    try {
      if ($password -cne [Runtime.InteropServices.Marshal]::PtrToStringBSTR($confirmPointer)) { throw 'Le password non coincidono.' }
    } finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($confirmPointer); $confirmation.Dispose() }
  }
  $start = New-Object Diagnostics.ProcessStartInfo
  $start.FileName = (Resolve-Path -LiteralPath $Eseguibile).Path
  $start.Arguments = '--neb-transfer'
  $start.WorkingDirectory = Split-Path $start.FileName -Parent
  $start.UseShellExecute = $false
  $start.CreateNoWindow = $true
  $start.RedirectStandardOutput = $true
  $start.RedirectStandardError = $true
  $start.StandardOutputEncoding = New-Object Text.UTF8Encoding($false)
  $start.StandardErrorEncoding = New-Object Text.UTF8Encoding($false)
  $start.EnvironmentVariables.Remove('ELECTRON_RUN_AS_NODE')
  $start.EnvironmentVariables.Remove('NEB_INSTANCE')
  $start.EnvironmentVariables.Remove('ELECTRON_RENDERER_URL')
  $start.EnvironmentVariables.Remove('NEB_ENV_FILE')
  if ($EnvFile) { $start.EnvironmentVariables['NEB_ENV_FILE'] = (Resolve-Path -LiteralPath $EnvFile).Path }
  $action = if ($Azione -eq 'Esporta') { 'export' } else { 'import' }
  $start.EnvironmentVariables['NEB_TRANSFER_REQUEST'] = (@{ action = $action; path = $archivePath; password = $password } | ConvertTo-Json -Compress)
  $child = New-Object Diagnostics.Process
  $child.StartInfo = $start
  [void]$child.Start()
  $start.EnvironmentVariables.Remove('NEB_TRANSFER_REQUEST')
  $stdout = $child.StandardOutput.ReadToEndAsync()
  $stderr = $child.StandardError.ReadToEndAsync()
  if (-not $child.WaitForExit(120000)) { $child.Kill(); throw 'Trasferimento scaduto. Verifica che NEB sia chiuso.' }
  $outputText = $stdout.GetAwaiter().GetResult()
  $errorText = $stderr.GetAwaiter().GetResult()
  if ($child.ExitCode -ne 0) { throw "Operazione non riuscita. $errorText" }
  $result = ($outputText -split '\r?\n' | Where-Object { $_.StartsWith('{') } | Select-Object -Last 1) | ConvertFrom-Json
  if (-not $result.ok) { throw 'NEB non ha confermato il trasferimento.' }
  Write-Host $result.message
  if ($result.previousData) { Write-Host ('Copia precedente: ' + $result.previousData) }
  Write-Host ('Archivio: ' + $archivePath)
} finally {
  $password = $null
  [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($pointer)
  $secret.Dispose()
  if ($child) { $child.Dispose() }
}
