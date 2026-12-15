import { ipcMain, type IpcMainInvokeEvent, type WebContents } from 'electron'
import { join } from 'node:path'
import type { NativeBridge } from '../outlier/bridge'
import { TestSession } from './session'
import { CompanionRelay } from './relay'

export function registerTestIpc(getWebContents: () => WebContents | undefined, bridge: NativeBridge) {
  const desktopState = () => ({ ...session.state, pairing: relay.info })
  function publish(): void {
    const web = getWebContents()
    if (web && !web.isDestroyed()) web.send('test:changed', desktopState())
    relay.publish(session.state)
  }
  const session = new TestSession((sessionId, image, signal) =>
    bridge.request('browser', 'test-read', { sessionId, image }, signal), publish)
  const relay = new CompanionRelay(join(__dirname, '../companion'), async command => session.command(command), publish)
  const timer = setInterval(() => void session.poll(), 2000)
  timer.unref()

  function authorize(event: IpcMainInvokeEvent): void {
    if (event.sender !== getWebContents() || event.senderFrame !== event.sender.mainFrame) throw new Error('Untrusted window.')
  }
  ipcMain.handle('test:state', event => { authorize(event); return desktopState() })
  ipcMain.handle('test:command', async (event, value: unknown) => {
    authorize(event)
    if (!value || typeof value !== 'object' || !('action' in value)) throw new Error('Comando non valido.')
    if (value.action === 'pair') {
      const address = 'address' in value ? value.address : undefined
      if (address !== undefined && typeof address !== 'string') throw new Error('Indirizzo non valido.')
      await relay.start(address)
    } else if (value.action === 'unpair') await relay.close()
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
    }
  }
}
