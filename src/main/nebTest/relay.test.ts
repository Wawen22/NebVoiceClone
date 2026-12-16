import { once } from 'node:events'
import { mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { WebSocket } from 'ws'
import { connectCompanion } from '../../renderer/src/test/transport'
import type { TestState } from '../../shared/nebTest'
import { CompanionRelay } from './relay'

const local = '127.0.0.1'
const state: TestState = {
  phase: 'idle', status: 'Pronto', history: [], costUsd: 0, model: 'test',
  settings: { model: 'google/gemini-4-hydrogen', automatic: true, language: 'it', reasoning: 'low', capture: 'text', instructions: '' }
}

describe('Companion LAN relay', { timeout: 15_000 }, () => {
  let relay: CompanionRelay
  let root: string
  const command = vi.fn<(command: unknown) => Promise<void>>().mockResolvedValue(undefined)
  const clients: ReturnType<typeof connectCompanion>[] = []

  beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), 'neb-companion-'))
    await mkdir(join(root, 'assets'))
    await writeFile(join(root, 'companion.html'), 'companion')
    await writeFile(join(root, 'assets', 'app.js'), 'app')
    await writeFile(join(root, 'index.html'), 'desktop')
    command.mockClear()
    relay = new CompanionRelay(root, command, () => relay.publish({ ...state, pairing: relay.info }))
    await relay.start(local)
  })

  afterEach(async () => {
    for (const client of clients.splice(0)) client.close()
    await relay.close()
    vi.useRealTimers()
    vi.unstubAllGlobals()
    await rm(root, { recursive: true })
  })

  it('only serves companion assets and rejects foreign origins, hosts and public binds', async () => {
    if (process.platform !== 'win32') {
      await symlink(join(root, 'index.html'), join(root, 'assets', 'alias.js'))
      await relay.start(local)
    }
    const url = new URL(relay.info.url!)
    expect(relay.info.reached).toBe(false)
    expect(await (await fetch(url)).text()).toBe('companion')
    expect(relay.info.reached).toBe(true)
    expect(await (await fetch(url.origin + '/assets/app.js')).text()).toBe('app')
    for (const path of ['/index.html', '/assets/%2e%2e/index.html', '/assets/alias.js', '/assets/app.js.map']) {
      expect((await fetch(url.origin + path)).status).toBe(404)
    }
    for (const headers of [{ Origin: 'http://example.org' }, { Host: 'example.org', Origin: url.origin }]) {
      const ws = new WebSocket('ws://' + url.host + '/ws', { headers })
      await expect(once(ws, 'open')).rejects.toThrow('403')
    }
    await expect(relay.start('0.0.0.0')).rejects.toThrow('IPv4')
    await expect(relay.start('8.8.8.8')).rejects.toThrow('IPv4')
    expect(relay.info.url).toBe(url.href)
  })

  async function attempt(url: URL, resume: string) {
    const client = new WebSocket('ws://' + url.host + '/ws', { origin: url.origin })
    await once(client, 'open')
    client.send(JSON.stringify({ type: 'pair', token: url.hash.slice(1), resume }))
    return client
  }

  it('consumes a QR once, issues a new QR on disconnect and revokes both credentials on restart', async () => {
    expect(relay.info.qr).toMatch(/^data:image\/png;base64,/)
    const url = new URL(relay.info.url!)
    const first = await attempt(url, 'a'.repeat(64))
    await once(first, 'message')
    expect(relay.info.connected).toBe(true)
    expect(relay.info.url).toBeUndefined()
    const duplicate = await attempt(url, 'b'.repeat(64))
    expect((await once(duplicate, 'close'))[0]).toBe(4001)
    first.close()
    await vi.waitFor(() => expect(relay.info.qr).toBeTruthy(), { timeout: 5000 })
    const fresh = new URL(relay.info.url!)
    expect(fresh.hash).not.toEqual(url.hash)
    const second = await attempt(fresh, 'b'.repeat(64))
    await once(second, 'message')
    const retired = await attempt(url, 'a'.repeat(64))
    expect((await once(retired, 'close'))[0]).toBe(4001)
    const closed = once(second, 'close')
    await relay.start(local)
    await closed
    const restarted = new URL(relay.info.url!)
    restarted.hash = fresh.hash
    const revoked = await attempt(restarted, 'b'.repeat(64))
    expect((await once(revoked, 'close'))[0]).toBe(4001)
    expect(command).not.toHaveBeenCalled()
  })

  it('denies a late QR even when the expiry timer has not run yet', async () => {
    const url = new URL(relay.info.url!)
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(relay.info.expiresAt! + 1)
    const late = await attempt(url, 'a'.repeat(64))
    expect((await once(late, 'close'))[0]).toBe(4001)
    expect(relay.info.connected).toBe(false)
  })

  it('shuts down an unused listener when the QR expires', async () => {
    vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] })
    await relay.start(local)
    await vi.advanceTimersByTimeAsync(relay.info.expiresAt! - Date.now())
    expect(relay.info.address).toBeUndefined()
    expect(relay.info.url).toBeUndefined()
  })

  it('pairs the browser, handles command acknowledgements and reloads without a QR', async () => {
    const url = new URL(relay.info.url!)
    const store = new Map<string, string>()
    vi.stubGlobal('location', url)
    vi.stubGlobal('history', { replaceState: () => { url.hash = '' } })
    vi.stubGlobal('sessionStorage', { setItem: store.set.bind(store), getItem: store.get.bind(store) })
    vi.stubGlobal('WebSocket', class extends WebSocket {
      constructor(endpoint: string) { super(endpoint, { origin: url.origin }) }
    })
    const onState = vi.fn()
    const onConnection = vi.fn()
    const client = connectCompanion(onState, onConnection)
    clients.push(client)
    await vi.waitFor(() => expect(onState).toHaveBeenCalledWith(state), { timeout: 5000 })
    expect(url.hash).toBe('')
    expect(onConnection).toHaveBeenLastCalledWith('')
    await client.send({ action: 'refresh' })
    expect(command).toHaveBeenCalledWith({ action: 'refresh' })
    command.mockRejectedValueOnce(new Error('private PC details'))
    await expect(client.send({ action: 'analyze' })).rejects.toThrow('Comando rifiutato')
    client.close()
    await vi.waitFor(() => expect(relay.info.qr).toBeTruthy(), { timeout: 5000 })
    onState.mockClear()
    clients.push(connectCompanion(onState, onConnection))
    await vi.waitFor(() => expect(onState).toHaveBeenCalledWith(state), { timeout: 5000 })
    expect(relay.info.connected).toBe(true)
    expect(command).toHaveBeenCalledTimes(2)
  })
})
