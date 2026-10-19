import { execFileSync } from 'node:child_process'
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

// WSL interop can leave redirected Windows stdin open: ReadToEnd then never
// receives EOF. Use a temporary fixture file instead of the cross-OS pipe.
export function runPowershellFixture(powershell: string, script: string, base64Source: string): string {
  const directory = mkdtempSync(join(tmpdir(), 'neb-powershell-fixture-'))
  const sourcePath = join(directory, 'source.txt')
  try {
    writeFileSync(sourcePath, base64Source)
    const windowsPath = process.platform === 'win32' ? sourcePath : execFileSync('wslpath', ['-w', sourcePath], { encoding: 'utf8' }).trim()
    const command = script.replace('[Console]::In.ReadToEnd()', `[IO.File]::ReadAllText('${windowsPath.replaceAll("'", "''")}')`)
    return execFileSync(powershell, ['-NoProfile', '-NonInteractive', '-EncodedCommand', Buffer.from(command, 'utf16le').toString('base64')], { encoding: 'utf8', timeout: 30_000, windowsHide: true })
  } finally { rmSync(directory, { recursive: true, force: true }) }
}
