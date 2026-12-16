import { companionCipher, randomHex } from '../../../shared/companionCrypto'
import { RemoteError, remoteRequest, type RemoteState } from '../../../shared/companionRemote'
import type { TestCommand, TestState } from '../../../shared/nebTest'

const storageKey = 'neb.companion.internet'

export function connectRemoteCompanion(onState: (state: TestState) => void, onConnection: (message: string) => void) {
  const fragment = location.hash.slice(8)
  let stored = ''
  try { stored = sessionStorage.getItem(storageKey) ?? '' } catch { /* Storage may be disabled. */ }
  const [room, invite, secret] = (fragment || stored).split('.')
  const phone = fragment ? randomHex() : invite
  const valid = (value: string, length: number) => value?.length === length && /^[a-f0-9]+$/.test(value)
  if (!valid(room, 32) || !valid(invite, 64) || !valid(secret, 64)) throw new Error('Scansiona il QR Internet mostrato da NEB Test.')
  const cipher = companionCipher(secret, room)
  const request = (action: string, body?: Record<string, unknown>) => remoteRequest<RemoteState>(location.origin, room, phone, action, body)
  let joined = !fragment
  let closed = false
  let online = false
  let timer: ReturnType<typeof setTimeout> | undefined
  let lastPayload: string | undefined
  let pending: { id: string; finish: (error?: string) => void } | undefined
  const accept = async (result: RemoteState) => {
    if (closed) return
    online = result.online
    onConnection(online ? '' : 'PC non raggiungibile. Riconnessione in corso.')
    if (!result.payload || result.payload === lastPayload) return
    const message = await (await cipher).open(result.payload, 'state') as { state?: TestState; ack?: { id: string; ok: boolean } }
    if (closed) return
    lastPayload = result.payload
    if (message.state) onState(message.state)
    if (pending && message.ack?.id === pending.id) pending.finish(message.ack.ok ? undefined : 'Comando rifiutato dal PC.')
  }
  async function poll() {
    if (closed) return
    try {
      if (!joined) {
        const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(phone))
        const verifier = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('')
        try { await remoteRequest(location.origin, room, invite, 'join', { phone: verifier }) }
        catch (error) {
          if (!(error instanceof RemoteError && error.status === 410)) throw error
          await request('phone')
        }
        if (closed) return
        joined = true
        try { sessionStorage.setItem(storageKey, `${room}.${phone}.${secret}`) } catch { /* This tab can still reconnect. */ }
        history.replaceState(null, '', location.pathname)
      }
      await accept(await request('phone'))
    } catch (error) {
      if (closed) return
      online = false
      if (error instanceof RemoteError && [403, 410].includes(error.status)) {
        pending?.finish('Sessione terminata.')
        try { sessionStorage.removeItem(storageKey) } catch { /* Storage may be disabled. */ }
        onConnection('Sessione scaduta o revocata. Scansiona un nuovo QR dal PC.')
        return
      }
      onConnection('Connessione interrotta. Riconnessione in corso.')
    }
    if (!closed) timer = setTimeout(() => void poll(), online ? 2500 : 5000)
  }
  onConnection('Connessione al PC...')
  void poll()

  return {
    async send(command: TestCommand) {
      if (!online || closed || pending) throw new Error('Companion disconnesso o occupato.')
      const id = randomHex(16)
      return new Promise<void>((resolve, reject) => {
        const deadline = setTimeout(() => pending?.finish('Nessuna conferma dal PC. Verifica lo stato prima di riprovare.'), 20_000)
        pending = { id, finish(error) {
          clearTimeout(deadline)
          pending = undefined
          if (error) reject(new Error(error))
          else resolve()
        } }
        void cipher.then(value => value.seal({ command, expiresAt: Date.now() + 15_000 }, `command:${id}`))
          .then(payload => closed ? undefined : request('phone', { id, payload }))
          .catch(error => { if (pending?.id === id) pending.finish(error.message) })
      })
    },
    close() {
      closed = true
      clearTimeout(timer)
      pending?.finish('Connessione interrotta.')
    }
  }
}