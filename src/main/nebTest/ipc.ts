import { app, dialog, ipcMain, type IpcMainInvokeEvent, type WebContents } from 'electron'
import { execFile } from 'node:child_process'
import { isIPv4 } from 'node:net'
import { promisify } from 'node:util'
import { COMPANION_PORT } from '../../shared/nebTest'
import { join } from 'node:path'
import type { NativeBridge } from '../outlier/bridge'
import { TestSession } from './session'
import { CompanionRelay } from './relay'
import { RemoteCompanion } from './remote'

// Desktop-only action. The phone cannot choose the executable, address or port.
async function allowPhone(relay: CompanionRelay): Promise<void> {
  const { address, addresses } = relay.info
  if (process.platform !== 'win32' || !app.isPackaged || !address || !isIPv4(address) ||
      address === '127.0.0.1' || !addresses.includes(address)) throw new Error('Genera un QR Wi-Fi nell’app installata.')
  const name = 'NEB Companion ' + address
  const { response } = await dialog.showMessageBox({
    type: 'question', buttons: ['Annulla', 'Consenti'], defaultId: 0, cancelId: 0,
    title: 'NEB Companion', message: 'Consenti l’accesso dalla sottorete locale?',
    detail: `Windows aggiungerà una regola permanente solo per NEB Voice Console su ${address}:${COMPANION_PORT} TCP, anche se la rete è classificata pubblica. Usa questa opzione solo su una rete fidata. Puoi rimuovere “${name}” dalle regole in ingresso di Windows Defender Firewall.`
  })
  if (response !== 1 || relay.info.address !== address) throw new Error('Configurazione annullata.')
  const system = join(process.env.SystemRoot ?? 'C:\\Windows', 'System32')
  const netsh = join(system, 'netsh.exe')
  const rule = `advfirewall firewall add rule name="${name}" dir=in action=allow program="${process.execPath}" protocol=TCP localport=${COMPANION_PORT} localip=${address} remoteip=LocalSubnet profile=any edge=no`
  const quote = (s: string) => "'" + s.replaceAll("'", "''") + "'"
  const command = `$ErrorActionPreference='Stop'
$result = Start-Process -FilePath ${quote(netsh)} -ArgumentList ${quote(rule)} -Verb RunAs -WindowStyle Hidden -Wait -PassThru
exit $result.ExitCode`
  try {
    await promisify(execFile)(join(system, 'WindowsPowerShell', 'v1.0', 'powershell.exe'),
      ['-NoProfile', '-NonInteractive', '-Command', command], { windowsHide: true, timeout: 90000 })
  } catch { throw new Error('Regola non configurata. Verifica la conferma di amministratore di Windows.') }
}

export function registerTestIpc(getWebContents: () => WebContents | undefined, bridge: NativeBridge) {
  const desktopState = () => ({ ...session.state, pairing: remote.info ?? relay.info })
  function publish(): void {
    const web = getWebContents()
    if (web && !web.isDestroyed()) web.send('test:changed', desktopState())
    relay.publish(session.state)
    remote.publish(session.state)
  }
  const session = new TestSession((sessionId, image, signal) =>
    bridge.request('browser', 'test-read', { sessionId, image }, signal), publish)
  const relay = new CompanionRelay(join(__dirname, '../companion'), async command => session.command(command), publish)
  const remote = new RemoteCompanion(async command => session.command(command), publish)
  let pairingBusy = false
  const timer = setInterval(() => void session.poll(), 2000)
  timer.unref()

  function authorize(event: IpcMainInvokeEvent): void {
    if (event.sender !== getWebContents() || event.senderFrame !== event.sender.mainFrame) throw new Error('Untrusted window.')
  }
  ipcMain.handle('test:state', event => { authorize(event); return desktopState() })
  ipcMain.handle('test:command', async (event, value: unknown) => {
    authorize(event)
    if (!value || typeof value !== 'object' || !('action' in value)) throw new Error('Comando non valido.')
    if (value.action === 'pair' || value.action === 'unpair') {
      if (pairingBusy) throw new Error('Collegamento in corso.')
      pairingBusy = true
      try {
        if (value.action === 'unpair') {
          await remote.close()
          await relay.close()
        } else if ('mode' in value && value.mode === 'internet') {
          await relay.close()
          await remote.start()
        } else {
          const address = 'address' in value ? value.address : undefined
          if (address !== undefined && typeof address !== 'string') throw new Error('Indirizzo non valido.')
          await remote.close()
          await relay.start(address)
        }
      } finally { pairingBusy = false }
    } else if (value.action === 'allowPhone') await allowPhone(relay)
    else session.command(value)
    return desktopState()
  })

  return {
    event(message: Record<string, unknown>) {
      if (message.kind === 'testAssociated') session.associate(message)
      else if (typeof message.sessionId === 'string') session.disconnect(message.sessionId)
    },
    disconnect: () => session.disconnect(),
    close() {
      clearInterval(timer)
      session.command({ action: 'stop' })
      void relay.close()
      void remote.close().catch(() => undefined)
    }
  }
}
