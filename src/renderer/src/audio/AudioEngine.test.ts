import { afterEach, describe, expect, it, vi } from 'vitest'
import { BrowserAudioEngine } from './AudioEngine'

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('BrowserAudioEngine', () => {
  it.each([
    { retainRecording: true, outputDrainMs: 0 },
    { retainRecording: false, outputDrainMs: 350 }
  ])('keeps the output connected through the last buffered samples ($outputDrainMs ms)', async ({ retainRecording, outputDrainMs }) => {
    vi.useFakeTimers()
    const sources: { onended: (() => void) | null; stop: () => void }[] = []
    class FakeAudio {
      volume = 1
      currentTime = 0
      sinkId = 'default'
      src = ''
      srcObject: unknown = null
      async play(): Promise<void> {}
      load(): void {}
      pause(): void {}
      removeAttribute(): void {}
      async setSinkId(id: string): Promise<void> { this.sinkId = id }
    }
    class FakeAudioContext {
      currentTime = 0
      createMediaStreamDestination(): { stream: object } { return { stream: {} } }
      createBuffer(_channels: number, length: number): { getChannelData: () => Float32Array; duration: number } {
        return { getChannelData: () => new Float32Array(length), duration: length / 24000 }
      }
      createBufferSource(): object {
        const source = { buffer: null, onended: null as (() => void) | null, connect(): void {}, start(): void {}, stop(): void { this.onended?.() } }
        sources.push(source)
        return source
      }
      async resume(): Promise<void> {}
      async close(): Promise<void> {}
    }
    vi.stubGlobal('Audio', FakeAudio)
    vi.stubGlobal('AudioContext', FakeAudioContext)
    const recording = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:test')
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
    const scheduled = vi.fn()
    const engine = new BrowserAudioEngine({ scheduled, suspended: () => undefined }, { retainRecording, outputDrainMs })
    const ended = vi.fn()
    engine.onEnded(ended)
    await engine.beginStream('default')
    engine.appendPcm(Uint8Array.of(0, 0))
    engine.appendPcm(Uint8Array.of(0, 0))
    expect(scheduled).toHaveBeenCalledTimes(2)
    expect(scheduled.mock.calls[0]).toEqual([Uint8Array.of(0, 0), 0.04, 0])
    expect(scheduled.mock.calls[1][1]).toBeGreaterThan(scheduled.mock.calls[0][1])
    expect(engine.finishStream()).toBe(4 / 48000)
    expect(recording).toHaveBeenCalledTimes(retainRecording ? 1 : 0)
    expect(ended).not.toHaveBeenCalled()
    sources[0].onended?.()
    expect(ended).not.toHaveBeenCalled()
    sources[1].onended?.()
    if (outputDrainMs) {
      vi.advanceTimersByTime(349)
      expect(ended).not.toHaveBeenCalled()
      vi.advanceTimersByTime(1)
    }
    expect(ended).toHaveBeenCalledOnce()
    await engine.beginStream('default')
    engine.appendPcm(Uint8Array.of(0, 0))
    engine.finishStream()
    if (outputDrainMs) sources[2].onended?.()
    ended.mockClear()
    engine.stop()
    vi.advanceTimersByTime(500)
    expect(ended).not.toHaveBeenCalled()
    await engine.beginStream('default')
    engine.appendPcm(Uint8Array.of(0, 0))
    sources[3].onended?.()
    engine.finishStream()
    engine.stop()
    await Promise.resolve()
    vi.advanceTimersByTime(500)
    expect(ended).not.toHaveBeenCalled()
    await engine.beginStream('default')
    engine.appendPcm(Uint8Array.of(1, 0))
    sources[4].onended?.()
    vi.advanceTimersByTime(500)
    expect(ended).not.toHaveBeenCalled()
    engine.finishStream()
    await Promise.resolve()
    expect(ended).toHaveBeenCalledOnce()
    if (outputDrainMs) {
      await engine.beginStream('default')
      engine.appendPcm(Uint8Array.of(1, 0))
      sources[5].onended?.()
      vi.advanceTimersByTime(200)
      engine.appendPcm(Uint8Array.of(2, 0))
      engine.finishStream()
      vi.advanceTimersByTime(200)
      expect(ended).toHaveBeenCalledOnce()
      sources[6].onended?.()
      vi.advanceTimersByTime(350)
      expect(ended).toHaveBeenCalledTimes(2)
    }
    engine.dispose()
  })

  it('keeps the previous clip replayable when a new stream fails to start', async () => {
    const elements: FakeAudio[] = []
    let failStream = true
    class FakeAudio {
      volume = 1
      currentTime = 0
      duration = 1
      sinkId = 'default'
      src = ''
      srcObject: unknown = null
      onloadedmetadata: (() => void) | null = null
      onerror: (() => void) | null = null
      onended: (() => void) | null = null
      play = vi.fn(async () => {
        if (this === elements[1] && failStream) throw new Error('Stream playback failed')
      })

      constructor() { elements.push(this) }
      load(): void { queueMicrotask(() => this.onloadedmetadata?.()) }
      pause(): void {}
      removeAttribute(): void { this.src = '' }
      async setSinkId(deviceId: string): Promise<void> { this.sinkId = deviceId }
    }
    class FakeAudioContext {
      currentTime = 0
      createMediaStreamDestination(): { stream: object } { return { stream: {} } }
      async resume(): Promise<void> {}
      async close(): Promise<void> {}
    }
    vi.stubGlobal('Audio', FakeAudio)
    vi.stubGlobal('AudioContext', FakeAudioContext)
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:previous')
    const revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})

    const engine = new BrowserAudioEngine()
    await engine.loadBytes(Uint8Array.of(0, 0), 'audio/wav')
    await expect(engine.beginStream('default')).rejects.toThrow('Stream playback failed')
    await engine.replay('default')

    expect(elements[0].play).toHaveBeenCalledOnce()
    expect(revoke).not.toHaveBeenCalled()
    failStream = false
    await engine.beginStream('default')
    engine.stop()
    await engine.replay('default')
    expect(elements[0].play).toHaveBeenCalledTimes(2)
    expect(revoke).not.toHaveBeenCalled()
    engine.dispose()
    expect(revoke).toHaveBeenCalledWith('blob:previous')
  })
})
