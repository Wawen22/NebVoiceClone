import { createHash } from 'node:crypto'
import QRCode from 'qrcode'
import { companionCipher, randomHex } from '../../shared/companionCrypto'
import { RemoteError, remoteRequest, type RemoteCommand } from '../../shared/companionRemote'
import type { PairingInfo, TestState } from '../../shared/nebTest'

const hash = (value: string) => createHash('sha256').update(value).digest('hex')
const origin = 'https://neb-companion-probe.vercel.app'

type Room = {
  id: string; desktop: string; cipher: Awaited<ReturnType<typeof companionCipher>>
  info: PairingInfo; until: number; timer?: ReturnType<typeof setTimeout>; busy?: Promise<void>
  lastPayload?: string; ack?: { id: string; ok: boolean }
  closing?: boolean; seen: Map<string, number>
}

export class RemoteCompanion {
  private room?: Room
  private state?: TestState

  constructor(private readonly onCommand: (command: unknown) => Promise<void>, private readonly onChange: () => void) {}

  get info() { return this.room?.info }

  publish(state: TestState) { this.state = state }

  async start() {
    const host = process.env.NEB_COMPANION_HOST_KEY?.trim()
    if (!host || !/^[a-f0-9]{64}$/.test(host)) throw new Error('Configura NEB_COMPANION_HOST_KEY sul PC e riavvia NEB.')
    await this.close()
    const id = randomHex(16), desktop = randomHex(), invite = randomHex(), secret = randomHex()
    const cipher = await companionCipher(secret, id)
    const url = `${origin}/companion.html#remote=${id}.${invite}.${secret}`
    const qr = await QRCode.toDataURL(url)
    await remoteRequest(origin, id, host, 'create', { desktop: hash(desktop), invite: hash(invite) })
    const expiresAt = Date.now() + 300_000
    const room: Room = { id, desktop, cipher, seen: new Map(), until: Date.now() + 12 * 60 * 60_000,
      info: { addresses: [], connected: false, mode: 'internet', url, qr, expiresAt } }
    this.room = room
    this.onChange()
    this.schedule(room, 0)
  }

  async close() {
    const room = this.room
    if (!room) return
    room.closing = true
    clearTimeout(room.timer)
    await room.busy
    try {
      await remoteRequest(origin, room.id, room.desktop, 'close')
    } catch (error) {
      if (!(error instanceof RemoteError) || error.status !== 410) {
        room.closing = false
        this.schedule(room, 2000)
        throw error
      }
    }
    this.room = undefined
    this.onChange()
  }

  private schedule(room: Room, delay: number) {
    if (this.room !== room || room.closing) return
    room.timer = setTimeout(() => {
      room.busy = this.tick(room).finally(() => { room.busy = undefined })
    }, delay)
    room.timer.unref()
  }

  private async tick(room: Room) {
    let delay = 2500
    try {
      if (Date.now() >= room.until || (!room.info.connected && room.info.expiresAt && Date.now() >= room.info.expiresAt)) {
        try { await remoteRequest(origin, room.id, room.desktop, 'close') } catch { /* Expiry is also enforced on the relay. */ }
        this.room = undefined
        this.onChange()
        return
      }
      const state = this.state
      const shared = state && { ...state, pairing: undefined, browser: state.browser && { ...state.browser, origin: '' },
        page: state.page && { title: state.page.title, text: '' }, history: state.history.slice(0, 5) }
      const data = JSON.stringify({ state: shared, ack: room.ack })
      const changed = room.lastPayload !== data
      const payload = changed ? await room.cipher.seal(JSON.parse(data), 'state') : undefined
      const result = await remoteRequest<{ paired: boolean; command?: RemoteCommand }>(origin, room.id, room.desktop, 'desktop',
        { payload: payload && payload.length <= 512_000 ? payload : undefined, ack: room.ack?.id })
      if (payload && payload.length <= 512_000) room.lastPayload = data
      const visibleChange = room.info.connected !== result.paired || !!room.info.error
      if (result.paired) room.info = { addresses: [], mode: 'internet', connected: true }
      else room.info.error = undefined
      if (visibleChange) this.onChange()
      if (result.command && !room.closing && result.command.id !== room.ack?.id) {
        let ok = false
        try {
            const value = await room.cipher.open(result.command.payload, `command:${result.command.id}`) as { command: unknown; expiresAt: number }
            const now = Date.now()
            for (const [id, until] of room.seen) if (until <= now) room.seen.delete(id)
            if (room.closing || !Number.isSafeInteger(value.expiresAt) || value.expiresAt <= now || value.expiresAt > now + 30_000 ||
              now >= result.command.until || room.seen.has(result.command.id)) throw new Error('Comando scaduto o duplicato.')
            room.seen.set(result.command.id, value.expiresAt)
            await this.onCommand(value.command)
          ok = true
        } catch { /* Rejected commands still receive an acknowledgement. */ }
        room.ack = { id: result.command.id, ok }
        delay = 0
      }
    } catch (error) {
      if (error instanceof RemoteError && error.status === 410) { this.room = undefined; this.onChange(); return }
      if (!(error instanceof RemoteError && error.status === 409) && !room.info.error) {
        room.info.error = 'Relay Internet non raggiungibile. Nuovo tentativo in corso.'
        this.onChange()
      }
      delay = 5000
    } finally {
      this.schedule(room, delay)
    }
  }
}