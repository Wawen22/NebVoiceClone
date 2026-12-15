import { readFileSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import { createContext, runInContext } from 'node:vm'
import { afterEach, expect, it, vi } from 'vitest'

type Packet = { kind: string; requestId?: string; target?: Record<string, unknown>; [key: string]: unknown }
function event<T extends (...args: never[]) => unknown>() {
  const listeners: T[] = []
  return { addListener: (callback: T) => { listeners.push(callback) }, emit: (...args: Parameters<T>) => listeners.map((listener) => listener(...args)).at(-1) }
}
function connector() {
  const tab = { id: 1, windowId: 2, url: 'https://chatgpt.com/c/test', title: 'Saluto informale', active: true, status: 'complete' }
  const frame = { documentId: 'document-test', result: { text: 'Question A', visual: true, canCapture: true } }
  const incoming = event<(message: Packet) => Promise<void>>()
  const disconnected = event<() => void>()
  const onMessage = event<(message: Packet, sender: { url: string; tab?: { id: number } }, reply: (value: Record<string, unknown>) => void) => unknown>()
  const onUpdated = event<(id: number, change: { status?: string; url?: string }, details?: typeof tab) => void>()
  const postMessage = vi.fn<(message: Packet) => void>()
  const chrome = {
    runtime: {
      onMessage, lastError: undefined as { message: string } | undefined,
      getURL: (path: string) => 'chrome-extension://test/' + path,
      connectNative: () => ({ onMessage: incoming, onDisconnect: disconnected, postMessage }),
      getContexts: async () => [{ contextType: 'OFFSCREEN_DOCUMENT' }],
      sendMessage: vi.fn(async () => ({ ok: true }))
    },
    tabs: { query: async () => [tab], get: vi.fn(async () => ({ ...tab })),
      captureVisibleTab: vi.fn(async () => 'data:image/jpeg;base64,AAAA'),
      onActivated: event<() => void>(), onReplaced: event<(added: number, removed: number) => void>(),
      // Identity checks model a reloaded tab, whose new document has no content script.
      sendMessage: async (_id: number, message: { action: string }) => {
        if (message.action === 'identity') throw new Error('Receiving end does not exist.')
        return { documentId: 'document-1', url: tab.url }
      },
      onRemoved: event<(id: number) => void>(), onUpdated },
    scripting: { executeScript: vi.fn(async () => [frame]) },
    tabCapture: { getMediaStreamId: vi.fn(async () => 'stream-id') }
  }
  const context = createContext({ chrome, URL, crypto: { randomUUID }, setTimeout, clearTimeout, setInterval, clearInterval,
    importScripts: (path: string) => runInContext(readFileSync('browser-extension/' + path, 'utf8'), context) })
  runInContext(readFileSync('browser-extension/background.js', 'utf8'), context)
  const send = (kind: string) => new Promise<Record<string, unknown>>((resolve) => {
    onMessage.emit({ kind }, { url: chrome.runtime.getURL('popup.html') }, resolve)
  })
  const associate = async () => {
    const reply = send('associate')
    await vi.waitFor(() => expect(postMessage).toHaveBeenCalledWith(expect.objectContaining({ kind: 'associated' })))
    const packet = postMessage.mock.calls.find(([value]) => value.kind === 'associated')![0]
    return { reply, packet }
  }
  const confirm = (packet: Packet, target = packet.target) => incoming.emit({ kind: 'browser', action: 'associated', requestId: packet.requestId, payload: { target } })
  const testAssociate = async () => {
    const reply = send('test-associate')
    await vi.waitFor(() => expect(postMessage).toHaveBeenCalledWith(expect.objectContaining({ kind: 'testAssociated' })))
    const { sessionId, requestId } = postMessage.mock.calls.find(([value]) => value.kind === 'testAssociated')![0]
    await incoming.emit({ kind: 'browser', action: 'test-associated', requestId, payload: { sessionId } })
    expect(await reply).toMatchObject({ connected: true, title: tab.title })
    return sessionId
  }
  const request = async (sessionId: unknown, action = 'test-read', image = true, deadline = Date.now() + 2000) => {
    await incoming.emit({ kind: 'browser', action, payload: { sessionId, image }, requestId: 'req', deadline })
    return postMessage.mock.calls.at(-1)![0] as Packet & { result?: { revision: string; image?: string } }
  }
  return { send, associate, confirm, chrome, disconnected, postMessage, onUpdated, tab, frame, testAssociate, request }
}
afterEach(() => vi.useRealTimers())

it('waits for NEB confirmation and reports connected separately from audio capture', async () => {
  const browser = connector()
  const { reply, packet } = await browser.associate()
  const replied = vi.fn()
  void reply.then(replied)
  expect(await browser.send('audio-status')).toMatchObject({ active: false, connected: false })
  expect(await browser.send('audio-start')).toMatchObject({ error: expect.stringContaining('Attendi la conferma') })
  expect(replied).not.toHaveBeenCalled()
  await browser.confirm(packet)
  expect(await reply).toEqual({ ok: true, title: 'Saluto informale' })
  expect(await browser.send('audio-status')).toMatchObject({ active: false, connected: true, title: 'Saluto informale' })
  expect(await browser.send('audio-start')).toEqual({ ok: true })
  expect(browser.chrome.tabCapture.getMediaStreamId).toHaveBeenCalledWith({ targetTabId: 1 })
  expect(await browser.send('audio-status')).toMatchObject({ active: true, connected: true })
})

it('reports native disconnection instead of a false association success and clears the error on reconnect', async () => {
  const browser = connector()
  const { reply } = await browser.associate()
  browser.chrome.runtime.lastError = { message: 'Native host has exited.' }
  browser.disconnected.emit()
  expect(await reply).toMatchObject({ error: expect.stringContaining('Native host has exited.') })
  expect(await browser.send('audio-start')).toMatchObject({ error: expect.stringContaining('Collegamento a NEB interrotto') })
  expect(await browser.send('audio-status')).toMatchObject({ connected: false, active: false, error: expect.stringContaining('Native host has exited.') })
  browser.postMessage.mockClear()
  const again = await browser.associate()
  await browser.confirm(again.packet)
  expect(await again.reply).toMatchObject({ ok: true })
  expect(await browser.send('audio-status')).toMatchObject({ connected: true, error: null })
})

it('times out when NEB does not confirm and never enables capture from an unconfirmed association', async () => {
  vi.useFakeTimers()
  const browser = connector()
  const { reply } = await browser.associate()
  await vi.advanceTimersByTimeAsync(5000)
  expect(await reply).toMatchObject({ error: expect.stringContaining('NEB non ha confermato') })
  expect(await browser.send('audio-status')).toMatchObject({ connected: false })
  expect(await browser.send('audio-start')).toMatchObject({ error: expect.stringContaining('NEB non ha confermato') })
  expect(browser.chrome.tabCapture.getMediaStreamId).not.toHaveBeenCalled()
})

it('rejects confirmation for another destination and stops a pending association on navigation', async () => {
  const browser = connector()
  const { reply, packet } = await browser.associate()
  await browser.confirm(packet, { ...packet.target, documentId: 'other-document' })
  expect(await reply).toMatchObject({ error: expect.stringContaining('scheda diversa') })
  expect(await browser.send('audio-status')).toMatchObject({ connected: false })
  browser.postMessage.mockClear()
  const again = await browser.associate()
  browser.onUpdated.emit(1, { status: 'loading' })
  expect(await again.reply).toMatchObject({ error: expect.stringContaining('Scheda ricaricata o pagina cambiata') })
  await browser.confirm(again.packet)
  expect(await browser.send('audio-status')).toMatchObject({ connected: false })
})

it('keeps one pending association when the popup is clicked repeatedly', async () => {
  const browser = connector()
  const { reply, packet } = await browser.associate()
  expect(await browser.send('associate')).toMatchObject({ error: expect.stringContaining('Collegamento in corso') })
  expect(await browser.send('associate')).toMatchObject({ error: expect.stringContaining('Collegamento in corso') })
  expect(browser.postMessage).toHaveBeenCalledTimes(1)
  await browser.confirm(packet)
  expect(await reply).toMatchObject({ ok: true })
})

it('keeps NEB Test authorization separate from Live and rejects stale or expired commands', async () => {
  const b = connector()
  const { reply, packet } = await b.associate()
  await b.confirm(packet)
  await reply
  await b.send('audio-start')
  const id = await b.testAssociate()
  expect(b.postMessage).toHaveBeenCalledWith(expect.objectContaining({ kind: 'testAssociated', sessionId: id, url: b.tab.url, tabId: 1, title: b.tab.title }))
  b.chrome.scripting.executeScript.mockClear()
  expect(await b.request('old')).toHaveProperty('error')
  expect(await b.request('old', 'test-stop')).toHaveProperty('error')
  expect(await b.request(id, 'test-read', true, Date.now() - 10)).toHaveProperty('error')
  expect(b.chrome.scripting.executeScript).not.toHaveBeenCalled()
  expect(await b.request(id, 'test-stop')).toMatchObject({ result: { stopped: true } })
  expect(b.postMessage).toHaveBeenCalledWith({ kind: 'testDetached', sessionId: id, reason: 'stopped' })
  expect(await b.request(id)).toHaveProperty('error')
  expect(await b.send('audio-status')).toMatchObject({ connected: true, active: true })
})

it('reads the authorized main frame on demand and changes revision only on URL or document changes', async () => {
  const b = connector()
  const id = await b.testAssociate()
  const first = await b.request(id, 'test-read', false)
  expect(first).toMatchObject({ kind: 'reply', requestId: 'req', result: { sessionId: id, text: 'Question A', visual: true, revision: expect.any(String) } })
  expect(b.chrome.scripting.executeScript).toHaveBeenCalledWith({ target: { tabId: 1, frameIds: [0] }, args: [b.tab.url], func: expect.any(Function) })
  expect(b.chrome.tabs.captureVisibleTab).not.toHaveBeenCalled()
  b.frame.result.text = 'Question B'
  const second = await b.request(id)
  expect(second.result).toMatchObject({ revision: first.result?.revision, text: 'Question B', image: 'data:image/jpeg;base64,AAAA' })
  b.tab.url += '?next'
  b.onUpdated.emit(1, { url: b.tab.url }, b.tab)
  const third = await b.request(id)
  expect(third.result?.revision).not.toEqual(first.result?.revision)
  b.onUpdated.emit(1, { status: 'loading' })
  b.frame.documentId = 'new-document'
  b.onUpdated.emit(1, { status: 'complete' }, b.tab)
  const fourth = await b.request(id)
  expect(fourth.result?.revision).not.toEqual(third.result?.revision)
  expect(fourth.result).toMatchObject({ sessionId: id, url: b.tab.url })
  b.disconnected.emit()
  expect(await b.send('test-status')).toMatchObject({ connected: false })
})

it('never sends screenshots of inactive, sensitive or switched tabs or oversized frames', async () => {
  const b = connector()
  const id = await b.testAssociate()
  b.tab.active = false
  expect((await b.request(id)).result).not.toHaveProperty('image')
  b.tab.active = true
  b.frame.result.canCapture = false
  expect((await b.request(id)).result).not.toHaveProperty('image')
  expect(b.chrome.tabs.captureVisibleTab).not.toHaveBeenCalled()
  b.frame.result.canCapture = true
  b.chrome.tabs.captureVisibleTab.mockImplementationOnce(async () => {
    b.chrome.tabs.onActivated.emit()
    return 'data:image/jpeg;base64,AAAA'
  })
  expect((await b.request(id)).result).not.toHaveProperty('image')
  b.chrome.tabs.captureVisibleTab.mockResolvedValueOnce('data:image/jpeg;base64,' + 'A'.repeat(550000))
  expect((await b.request(id)).result).not.toHaveProperty('image')
  b.chrome.tabs.captureVisibleTab.mockRejectedValueOnce(new Error('capture unavailable'))
  expect((await b.request(id)).result).toMatchObject({ text: 'Question A' })
  await b.send('test-stop')
})

it('denies local files and drops in-flight results and authorization on cross-origin navigation', async () => {
  const b = connector()
  b.tab.url = 'file:///local'
  expect(await b.send('test-associate')).toHaveProperty('error')
  b.tab.url = 'https://exercise.example/quiz'
  const id = await b.testAssociate()
  b.chrome.scripting.executeScript.mockImplementationOnce(async () => {
    b.onUpdated.emit(1, { url: 'https://exercise.example:8000/quiz' })
    return [b.frame]
  })
  expect(await b.request(id)).toHaveProperty('error')
  expect(b.postMessage).toHaveBeenCalledWith({ kind: 'testDetached', sessionId: id, reason: 'navigation' })
  expect(b.chrome.tabs.captureVisibleTab).not.toHaveBeenCalled()
  expect(await b.send('test-status')).toMatchObject({ connected: false })
})

it('revokes NEB Test on tab close and times out unconfirmed links', async () => {
  vi.useFakeTimers()
  const b = connector()
  const pending = b.send('test-associate')
  await vi.advanceTimersByTimeAsync(5100)
  expect(await pending).toHaveProperty('error')
  b.postMessage.mockClear()
  const id = await b.testAssociate()
  await vi.advanceTimersByTimeAsync(10000)
  expect(b.postMessage).toHaveBeenCalledWith({ kind: 'ping' })
  b.chrome.tabs.onRemoved.emit(2)
  expect(await b.send('test-status')).toMatchObject({ connected: true })
  b.chrome.tabs.onRemoved.emit(1)
  expect(b.postMessage).toHaveBeenCalledWith({ kind: 'testDetached', sessionId: id, reason: 'closed' })
  expect(await b.send('test-status')).toMatchObject({ connected: false })
})
