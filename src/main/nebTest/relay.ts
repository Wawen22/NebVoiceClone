import { randomBytes } from 'node:crypto'
import { lstat, readFile, readdir } from 'node:fs/promises'
import { createServer, type IncomingMessage, type Server } from 'node:http'
import { networkInterfaces } from 'node:os'
import { extname, join } from 'node:path'
import QRCode from 'qrcode'
import { WebSocket, WebSocketServer } from 'ws'
import { COMPANION_PORT, type PairingInfo, type TestState } from '../../shared/nebTest'

const pairingLifetime = 5 * 60_000
const loopback = '127.0.0.1'

function isPrivate(address: string): boolean {
  return /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(address)
}

function localAddresses(): string[] {
  const addresses = new Set<string>()
  const interfaces = Object.entries(networkInterfaces())
  // Prefer Wi-Fi/Ethernet over virtual adapters (WSL, Hyper-V) on Windows.
  const priority = (name: string) => /wi-?fi|wlan|wireless/i.test(name) ? 0 : /virtual|vethernet|vpn|docker/i.test(name) ? 2 : 1
  for (const [, entries] of interfaces.sort(([a], [b]) => priority(a) - priority(b))) {
    for (const entry of entries ?? []) {
      if (entry.family === 'IPv4' && !entry.internal && isPrivate(entry.address)) addresses.add(entry.address)
    }
  }
  return [...addresses, loopback]
}

const contentTypes: Record<string, string> = {
  '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml', '.png': 'image/png'
}

// Only serve files in the separate companion build. Request URLs never become file paths.
async function loadAssets(root: string) {
  const files = new Map<string, { type: string; data: Buffer }>()
  const html = join(root, 'companion.html')
  const assets = join(root, 'assets')
  if (!(await lstat(html)).isFile() || !(await lstat(assets)).isDirectory()) {
    throw new Error('Build Companion non disponibile.')
  }
  const page = { type: 'text/html; charset=utf-8', data: await readFile(html) }
  files.set('/', page)
  files.set('/companion.html', page)
  for (const file of await readdir(assets, { withFileTypes: true })) {
    const type = contentTypes[extname(file.name)]
    if (type && file.isFile()) files.set('/assets/' + file.name, { type, data: await readFile(join(assets, file.name)) })
  }
  return files
}

interface Listener {
  server: Server
  sockets: WebSocketServer
  address: string
  host: string
  reached?: boolean
  resume?: string
  client?: WebSocket
  invite?: { token: string; url: string; qr: string; expiresAt: number; timer: NodeJS.Timeout }
}

export class CompanionRelay {
  private listener?: Listener
  private lifecycle = Promise.resolve()

  constructor(
    private readonly rootDir: string,
    private readonly onCommand: (command: unknown) => Promise<void>,
    private readonly onChange: () => void
  ) {}

  get info(): PairingInfo {
    const listener = this.listener
    const invite = listener?.invite
    return {
      addresses: localAddresses(), address: listener?.address, connected: !!listener?.client, reached: listener?.reached,
      url: invite?.url, qr: invite?.qr, expiresAt: invite?.expiresAt
    }
  }

  publish(state: TestState): void {
    const client = this.listener?.client
    if (client?.readyState !== WebSocket.OPEN) return
    if (client.bufferedAmount > 8 * 1024 * 1024) return client.terminate()
    client.send(JSON.stringify({ type: 'state', state: { ...state, pairing: undefined } }))
  }

  start(address = localAddresses()[0]): Promise<void> {
    return this.enqueue(async () => {
      if (!localAddresses().includes(address)) throw new Error('Seleziona un indirizzo IPv4 locale disponibile.')
      const files = await loadAssets(this.rootDir)
      await this.stop()
      const server = createServer()
      const sockets = new WebSocketServer({ noServer: true, maxPayload: 16 * 1024 })
      const listener: Listener = { server, sockets, address, host: '' }
      const allowed = (request: IncomingMessage) => {
        const peer = request.socket.remoteAddress
        return this.listener === listener && request.headers.host === listener.host &&
          !!peer && (address === loopback ? peer === loopback : isPrivate(peer))
      }
      server.maxConnections = 32
      server.on('request', (request, response) => {
        const file = files.get(request.url ?? '')
        if (!allowed(request) || request.method !== 'GET' || !file ||
            (request.headers.origin && request.headers.origin !== 'http://' + listener.host)) {
          response.writeHead(404).end()
          return
        }
        if (file.type.startsWith('text/html') && !listener.reached) {
          listener.reached = true
          this.onChange()
        }
        response.writeHead(200, {
          'Content-Type': file.type,
          'Cache-Control': 'no-store',
          'Referrer-Policy': 'no-referrer',
          'X-Content-Type-Options': 'nosniff',
          'Cross-Origin-Resource-Policy': 'same-origin',
          'Content-Security-Policy': "default-src 'self'; base-uri 'none'; frame-ancestors 'none'; object-src 'none'; form-action 'none'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src ws://" + listener.host
        })
        response.end(file.data)
      })
      server.on('upgrade', (request, socket, head) => {
        if (!allowed(request) || request.url !== '/ws' || request.headers.origin !== 'http://' + listener.host) {
          socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n')
          return
        }
        sockets.handleUpgrade(request, socket, head, client => this.accept(listener, client))
      })
      await new Promise<void>((resolve, reject) => {
        server.once('error', reject)
        server.listen(address === loopback ? 0 : COMPANION_PORT, address, () => {
          server.off('error', reject)
          resolve()
        })
      })
      this.listener = listener
      try {
        const bound = server.address()
        if (!bound || typeof bound === 'string') throw new Error('Indirizzo Companion non disponibile.')
        listener.host = address + ':' + bound.port
        await this.invite(listener)
      } catch (error) {
        await this.stop()
        throw error
      }
    })
  }

  close(): Promise<void> {
    return this.enqueue(() => this.stop())
  }

  // Serialize re-pairing with shutdown so rapid clicks cannot leave an orphaned listener.
  private enqueue(operation: () => Promise<void>) {
    const result = this.lifecycle.then(operation)
    this.lifecycle = result.catch(() => {})
    return result
  }

  private async stop() {
    const listener = this.listener
    if (!listener) return
    this.listener = undefined
    clearTimeout(listener.invite?.timer)
    for (const socket of listener.sockets.clients) {
      socket.close(4003)
      socket.terminate()
    }
    listener.sockets.close()
    await new Promise<void>(resolve => {
      listener.server.close(() => resolve())
      listener.server.closeAllConnections()
    })
    this.onChange()
  }

  private async invite(listener: Listener) {
    const token = randomBytes(32).toString('base64url')
    const url = 'http://' + listener.host + '/#' + token
    const qr = await QRCode.toDataURL(url, { width: 320, margin: 4 })
    if (this.listener !== listener || listener.client) return
    listener.reached = false
    const timer = setTimeout(() => {
      if (listener.invite?.token === token && this.listener === listener) void this.close()
    }, pairingLifetime)
    listener.invite = { token, url, qr, expiresAt: Date.now() + pairingLifetime, timer }
    this.onChange()
  }

  private accept(listener: Listener, socket: WebSocket) {
    const deadline = setTimeout(() => socket.terminate(), 5000)
    let alive = true
    const heartbeat = setInterval(() => {
      if (!alive) return socket.terminate()
      alive = false
      socket.ping()
    }, 15_000)
    socket.on('pong', () => { alive = true })
    socket.on('error', () => socket.terminate())
    socket.on('close', () => {
      clearTimeout(deadline)
      clearInterval(heartbeat)
      if (this.listener !== listener || listener.client !== socket) return
      listener.client = undefined
      this.onChange()
      void this.invite(listener).catch(() => {
        if (this.listener === listener) void this.close()
      })
    })
    socket.on('message', (data, binary) => {
      if (this.listener !== listener || socket.readyState !== WebSocket.OPEN) return
      let message: Record<string, unknown>
      try {
        message = JSON.parse(data.toString())
      } catch {
        return socket.close(1007)
      }
      if (binary || !message || typeof message !== 'object') return socket.close(1008)
      if (listener.client !== socket) {
        const invite = listener.invite
        const fresh = invite && message.token === invite.token
        const returning = listener.resume && listener.resume === message.resume
        if (message.type !== 'pair' || typeof message.resume !== 'string' || !/^[a-f0-9]{64}$/.test(message.resume) ||
            (invite && Date.now() >= invite.expiresAt) || (!fresh && !returning)) return socket.close(4001)
        clearTimeout(deadline)
        clearTimeout(invite?.timer)
        listener.invite = undefined
        listener.resume = message.resume
        listener.client?.close(4002)
        listener.client = socket
        socket.send(JSON.stringify({ type: 'paired' }))
        this.onChange()
        return
      }
      if (message.type !== 'command' || !Number.isSafeInteger(message.id)) return socket.close(1008)
      const acknowledge = (ok: boolean) => {
        if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ type: 'ack', id: message.id, ok }))
      }
      void this.onCommand(message.command).then(() => acknowledge(true), () => acknowledge(false))
    })
  }
}
