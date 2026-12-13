import { describe, expect, it } from 'vitest'
import { LiveController, liveElapsedMs, type LiveTimingRecorder } from './controller'
import type { LiveConfig, LiveDecision, LiveTextEvent, LiveTurnRequest } from '../../../shared/live'
import type { LiveMaterial } from '../../../shared/liveMaterials'

const config: LiveConfig = { schemaVersion: 1, background: 'Esperienza documentata', persona: 'Diretto e naturale', selectedProfileId: 'interview', profiles: [{ id: 'interview', name: 'Colloquio', context: 'Sviluppo', language: 'it', tone: 'professional' }] }
const decision = (text = 'Partirei dal problema concreto.'): LiveDecision => ({ action: 'speak', transcript: 'Come affronti il debugging?', text, reason: 'Domanda completa', costUsd: 0.01, qwenMs: 100 })
const material: LiveMaterial = { id: 'code', name: 'Code', kind: 'text', text: 'const n = 1;', addedAt: 1 }
const frame = (voice = false): Uint8Array => {
  const pcm = new Uint8Array(3200)
  if (voice) { const view = new DataView(pcm.buffer); for (let i = 0; i < pcm.length; i += 2) view.setInt16(i, 3000, true) }
  return pcm
}
function deferred<T>() { let resolve!: (value: T) => void; let reject!: (error: unknown) => void; const promise = new Promise<T>((r, j) => { resolve = r; reject = j }); return { promise, resolve, reject } }
function setup(options: { transcribe?: boolean } = {}) {
  let now = 0
  const requests: LiveTurnRequest[] = [], signals: AbortSignal[] = [], transcriptions: LiveTurnRequest[] = []
  const replies: ReturnType<typeof deferred<LiveDecision>>[] = [], transcribed: ReturnType<typeof deferred<LiveDecision>>[] = []
  const plays: { text: string; signal: AbortSignal; start: () => boolean; timing: LiveTimingRecorder; done: ReturnType<typeof deferred<void>> }[] = []
  const controller = new LiveController({ now: () => now, changed: () => undefined,
    decide: (request, signal) => { requests.push(request); signals.push(signal); const next = deferred<LiveDecision>(); replies.push(next); return next.promise },
    speak: (text, signal, start, timing) => { const done = deferred<void>(); plays.push({ text, signal, start, timing, done }); return done.promise },
    ...(options.transcribe ? { transcribe: (request: LiveTurnRequest) => { transcriptions.push(request); const next = deferred<LiveDecision>(); transcribed.push(next); return next.promise } } : {})
  })
  const feed = (count: number, voice = false) => { for (let i = 0; i < count; i++) { now += 100; controller.feed(frame(voice)); controller.tick() } }
  return { controller, requests, signals, replies, plays, feed, transcriptions, transcribed, jump: (ms: number) => { now += ms }, advance: (ms: number) => { now += ms; controller.tick() } }
}
const settle = async () => { for (let i = 0; i < 5; i++) await Promise.resolve() }

describe('NEB Live free conversation', () => {
  it('preserves per-request Qwen timings in exported decision logs', async () => {
    const h = setup(); h.controller.start(config, false); h.feed(10, true); h.feed(15)
    h.replies[0].resolve({ ...decision(), qwenSteps: [{ kind: 'decision', durationMs: 100, costLookupMs: 0 }] }); await settle()
    expect(h.controller.snapshot.log.find(item => item.kind === 'decision')).toMatchObject({ qwenSteps: [{ kind: 'decision', durationMs: 100, costLookupMs: 0 }] })
  })
  it('starts reasoning after 1.5 seconds of observed silence by default', () => {
    const h = setup(); h.controller.start(config, false); h.feed(10, true); h.feed(14)
    expect(h.requests).toHaveLength(0)
    h.feed(1)
    expect(h.requests).toHaveLength(1)
  })
  it('records wall-clock time from last observed speech to first playback, not only synthesis', async () => {
    const h = setup(); h.controller.start(config, false, { silenceMs: 1500 }); h.feed(10, true); h.jump(700); h.feed(15)
    h.replies[0].resolve(decision()); await settle(); h.feed(3); h.feed(8)
    expect(h.plays[0].start()).toBe(true)
    expect(h.controller.snapshot.log.find(item => item.kind === 'turn-response')).toMatchObject({ durationMs: 3300, turnNumber: 1, breakdown: { beforeQwenMs: 2200, qwenMs: 0, beforeVoiceMs: 100, voiceStartMs: 1000 } })
    expect(h.controller.snapshot.log.find(item => item.kind === 'voice-start')).toMatchObject({ durationMs: 1000 })
  })
  it('correlates voice metrics and rejects late callbacks from a stopped session', async () => {
    const h = setup(); h.controller.start(config, false); h.feed(10, true); h.feed(15)
    h.replies[0].resolve(decision()); await settle(); h.feed(3)
    h.plays[0].timing('voice-first-chunk', 100, { providerId: 'gemini', modelId: 'gemini-test' })
    h.feed(2); h.plays[0].start()
    const response = h.controller.snapshot.log.find(item => item.kind === 'turn-response')!
    expect(response.responseId).toBeTruthy()
    expect(h.controller.snapshot.log.find(item => item.kind === 'voice-first-chunk')?.responseId).toBe(response.responseId)
    h.controller.stop(); h.controller.start(config, false)
    h.plays[0].timing('voice-generation', 9999, { providerId: 'fish-openrouter', modelId: 'stale' })
    expect(h.controller.snapshot.log.some(item => item.modelId === 'stale')).toBe(false)
  })
  it('never records response latency for an opening or cancelled playback', async () => {
    const opening = setup(); opening.controller.start(config, true)
    opening.replies[0].resolve({ ...decision(), transcript: '' }); await settle(); opening.feed(3); opening.plays[0].start()
    expect(opening.controller.snapshot.log.some(item => item.kind === 'turn-response')).toBe(false)
    const stopped = setup(); stopped.controller.start(config, false, { silenceMs: 1500 }); stopped.feed(10, true); stopped.feed(15)
    stopped.replies[0].resolve(decision()); await settle(); stopped.feed(3); stopped.controller.stop()
    expect(stopped.plays[0].start()).toBe(false)
    expect(stopped.controller.snapshot.log.some(item => item.kind === 'turn-response')).toBe(false)
  })
  it('records preparation and first-audible latency without mixing it with Qwen time', async () => {
    const h = setup(); h.controller.start(config, false); h.feed(10, true); h.feed(25)
    h.replies[0].resolve(decision()); await settle(); h.feed(3)
    h.feed(8); h.plays[0].start()
    expect(h.controller.snapshot.log.find((item) => item.kind === 'voice-start')).toMatchObject({ durationMs: 1000 })
    expect(h.controller.snapshot.log.find((item) => item.kind === 'decision')?.qwenMs).toBe(100)
    expect(h.controller.snapshot.log.some((item) => item.kind === 'reasoning-start')).toBe(true)
  })
  it('publishes and updates the unanswered transcript before voice, without duplicating the request or chat', async () => {
    const h = setup(); h.controller.start(config, false); h.feed(10, true); h.feed(25)
    h.replies[0].resolve({ ...decision(), action: 'wait', text: '', transcript: 'How do you' }); await settle()
    expect(h.controller.snapshot.history[0].text).toBe('How do you')
    const id = h.controller.snapshot.history[0].id
    h.feed(8, true); h.feed(25)
    expect(h.requests[1].history).toEqual([])
    h.replies[1].resolve({ ...decision(), transcript: 'How do you debug this?' }); await settle(); h.feed(3)
    expect(h.controller.snapshot.phase).toBe('preparing-voice')
    expect(h.controller.snapshot.history).toHaveLength(1)
    expect(h.controller.snapshot.history[0]).toMatchObject({ id, text: 'How do you debug this?' })
    h.plays[0].start(); expect(h.controller.snapshot.history.map((item) => item.role)).toEqual(['interlocutor', 'neb'])
  })

  it('stays listening during several minutes spent reading code', () => {
    const h = setup(); h.controller.start(config, false); h.feed(1800)
    expect(h.controller.snapshot.phase).toBe('listening')
    expect(h.requests).toEqual([])
  })

  it('tolerates a short packet delivery gap without inventing end-of-turn silence', () => {
    const h = setup(); h.controller.start(config, false); h.feed(10, true); h.advance(2200)
    expect(h.controller.snapshot.phase).toBe('listening'); expect(h.requests).toHaveLength(0)
    h.feed(10, true); h.feed(25)
    expect(h.requests).toHaveLength(1)
    expect(h.requests[0].audioPcm!.length).toBeGreaterThan(20 * 3200)
  })

  it('retries voice initialization once without a second Qwen call or duplicate transcript', async () => {
    const h = setup(); h.controller.start(config, false); h.feed(10, true); h.feed(25)
    h.replies[0].resolve(decision()); await settle(); h.feed(3)
    h.plays[0].done.reject(new Error('Gemini temporary failure')); await settle()
    expect(h.controller.snapshot.phase).toBe('ready')
    expect(h.plays[0].signal.aborted).toBe(true)
    expect(h.plays[0].start()).toBe(false)
    h.feed(18)
    expect(h.plays).toHaveLength(2); expect(h.requests).toHaveLength(1)
    expect(h.plays[1].text).toBe(h.plays[0].text)
    h.plays[1].start(); h.plays[1].done.resolve(); await settle()
    expect(h.controller.snapshot.phase).toBe('listening')
    expect(h.controller.snapshot.turns).toBe(1)
    expect(h.controller.snapshot.history).toHaveLength(2)
    expect(h.controller.snapshot.log.find(item => item.kind === 'turn-response')).toMatchObject({ durationMs: 4600, breakdown: { beforeQwenMs: 1500, qwenMs: 1000, beforeVoiceMs: 1800, voiceStartMs: 300 } })
  })

  it('bounds voice failures, preserves the question, and lets Stop cancel a queued recovery', async () => {
    const h = setup(); h.controller.start(config, false); h.feed(10, true); h.feed(25)
    h.replies[0].resolve(decision()); await settle(); h.feed(3)
    h.plays[0].done.reject(new Error('Temporary failure')); await settle(); h.feed(18)
    h.plays[1].done.reject(new Error('Still unavailable')); await settle(); h.feed(30)
    expect(h.plays).toHaveLength(2); expect(h.controller.snapshot.phase).toBe('paused')
    expect(h.controller.snapshot.history).toHaveLength(1)
    h.controller.resume(); h.controller.respondNow()
    expect(h.requests[1].audioPcm).toEqual(h.requests[0].audioPcm)
    h.replies[1].resolve(decision()); await settle(); h.feed(3)
    h.plays[2].done.reject(new Error('Temporary failure')); await settle()
    h.controller.stop(); h.feed(30)
    expect(h.plays).toHaveLength(3); expect(h.controller.snapshot.phase).toBe('stopped')
  })

  it('recovers a pre-audio voice timeout once and suppresses its obsolete stream', async () => {
    const h = setup(); h.controller.start(config, false); h.feed(10, true); h.feed(25)
    h.replies[0].resolve(decision()); await settle(); h.feed(3); h.feed(600)
    expect(h.controller.snapshot.phase).toBe('ready')
    expect(h.plays[0].signal.aborted).toBe(true); expect(h.plays[0].start()).toBe(false)
    h.feed(18); expect(h.plays).toHaveLength(2)
    h.feed(600); expect(h.controller.snapshot.phase).toBe('paused')
  })

  it('returns to listening after a partially spoken provider failure and never replays it', async () => {
    const h = setup(); h.controller.start(config, false); h.feed(10, true); h.feed(25)
    h.replies[0].resolve(decision()); await settle(); h.feed(3); h.plays[0].start()
    h.plays[0].done.reject(new Error('Gemini stream ended unexpectedly')); await settle(); h.feed(50)
    expect(h.controller.snapshot.phase).toBe('listening'); expect(h.plays).toHaveLength(1)
    expect(h.controller.snapshot.history.at(-1)?.partial).toBe(true)
    h.feed(10, true); h.feed(25)
    expect(h.requests[1].history.at(-1)?.partial).toBe(true)
  })

  it('does not interrupt playing voice on sparse noise bursts', async () => {
    const h = setup(); h.controller.start(config, true)
    h.replies[0].resolve({ ...decision(), transcript: '' }); await settle(); h.feed(3); h.plays[0].start()
    for (let i = 0; i < 5; i++) { h.feed(1, true); h.feed(2) }
    expect(h.controller.snapshot.phase).toBe('speaking')
    expect(h.plays[0].signal.aborted).toBe(false)
    h.feed(12, true)
    expect(h.controller.snapshot.phase).toBe('listening'); expect(h.plays[0].signal.aborted).toBe(true)
  })

  it('completes sixty turns over half an hour with bounded recovery, unique transcripts and no unsolicited pauses', async () => {
    const h = setup(); h.controller.start({ ...config, limits: { durationMinutes: 45, maxTurns: 100, maxCostUsd: 5 } }, false)
    for (let i = 0; i < 60; i++) {
      h.feed(210); h.feed(50, true); h.feed(25)
      h.replies[i].resolve({ ...decision(`Answer ${i}`), transcript: `Question ${i}` }); await settle(); h.feed(3)
      if (i % 10 === 0) { h.plays.at(-1)!.done.reject(new Error('Transient voice failure')); await settle(); h.feed(18) }
      const play = h.plays.at(-1)!; expect(play.start()).toBe(true)
      h.feed(20); play.done.resolve(); await settle()
      expect(h.controller.snapshot.phase).toBe('listening')
    }
    expect(h.controller.snapshot.turns).toBe(60)
    expect(h.controller.snapshot.history).toHaveLength(120)
    expect(new Set(h.controller.snapshot.history.map((item) => item.id)).size).toBe(120)
    expect(h.controller.snapshot.log.filter((item) => item.kind === 'pause')).toHaveLength(0)
    expect(h.controller.snapshot.log.at(-1)!.atMs).toBeGreaterThan(30 * 60000)
  })

  it.each(['', 'Come affronti il debugging?'])('keeps unanswered audio for a manual retry before automatic recovery: %j', async (transcript) => {
    const h = setup(); h.controller.start(config, false); h.feed(10, true); h.feed(25)
    const originalAudio = h.requests[0].audioPcm
    h.replies[0].resolve({ action: 'wait', transcript, text: '', reason: 'Correzione incompleta', costUsd: null, knownCostUsd: 0.004, repairAttempted: true, retryable: true, qwenMs: 200 })
    await settle(); h.feed(20)
    expect(h.controller.snapshot.phase).toBe('listening')
    expect(h.controller.snapshot.history).toHaveLength(transcript ? 1 : 0)
    expect(h.controller.snapshot.costUsd).toBe(0.004)
    expect(h.controller.snapshot.costKnown).toBe(false)
    expect(h.requests).toHaveLength(1)
    expect(h.controller.canRespond).toBe(true)
    h.controller.respondNow()
    expect(h.requests[1].audioPcm).toEqual(originalAudio)
    h.replies[1].resolve(decision()); await settle(); h.feed(3)
    expect(h.plays[0].start()).toBe(true)
    expect(h.controller.snapshot.turns).toBe(1)
  })

  it('automatically retries an incomplete decision at end of turn once and never loops on the same question', async () => {
    const h = setup(); h.controller.start(config, false); h.feed(10, true); h.feed(25)
    const incomplete: LiveDecision = { action: 'wait', transcript: '', text: '', reason: 'Correzione incompleta', costUsd: 0.004, repairAttempted: true, retryable: true, qwenMs: 200 }
    h.replies[0].resolve(incomplete); await settle(); h.feed(80)
    expect(h.requests).toHaveLength(2)
    expect(h.requests[1].endOfTurn).toBe(true)
    expect(h.requests[1].audioPcm).toEqual(h.requests[0].audioPcm)
    h.replies[1].resolve(incomplete); await settle(); h.feed(200)
    expect(h.requests).toHaveLength(2)
    expect(h.controller.snapshot.phase).toBe('listening')
    expect(h.controller.canRespond).toBe(true)
    expect(h.controller.snapshot.history).toHaveLength(0)
    h.feed(8, true); h.feed(25)
    h.replies[2].resolve(incomplete); await settle(); h.feed(80)
    expect(h.requests).toHaveLength(4)
    expect(h.requests[3].endOfTurn).toBe(true)
  })

  it('lets new speech resume normal turn detection after an incomplete repaired decision', async () => {
    const h = setup(); h.controller.start(config, false); h.feed(10, true); h.feed(25)
    h.replies[0].resolve({ action: 'wait', transcript: '', text: '', reason: 'Correzione incompleta', costUsd: 0.004, repairAttempted: true, retryable: true, qwenMs: 200 })
    await settle(); h.feed(8, true); h.feed(25)
    expect(h.requests).toHaveLength(2)
    expect(h.requests[1].audioPcm!.length).toBeGreaterThan(h.requests[0].audioPcm!.length)
    expect(h.controller.snapshot.phase).toBe('thinking')
  })

  it('keeps preloaded materials through Start and clears them with New conversation', () => {
    const h = setup(); h.controller.addMaterial(material); h.controller.start(config, false)
    h.feed(4, true); h.feed(25)
    expect(h.requests[0].materials).toEqual([material])
    h.controller.stop(); expect(h.controller.snapshot.materials).toHaveLength(1)
    h.controller.reset(); expect(h.controller.snapshot.materials).toHaveLength(0)
  })

  it('reasons again with updated material without pausing or losing a pending question', async () => {
    const h = setup(); h.controller.start(config, false); h.feed(10, true); h.feed(25)
    const bytes = h.requests[0].audioPcm!.length
    h.controller.addMaterial(material)
    expect(h.signals[0].aborted).toBe(true)
    expect(h.controller.snapshot.phase).toBe('listening')
    h.feed(1)
    expect(h.requests).toHaveLength(2)
    expect(h.requests[1].materials).toEqual([material])
    expect(h.requests[1].audioPcm!.length).toBe(bytes)
    h.replies[0].resolve(decision('Old response')); await settle()
    expect(h.plays).toHaveLength(0)
    h.replies[1].resolve(decision('Updated response')); await settle(); h.feed(3)
    expect(h.plays[0].text).toBe('Updated response')
  })

  it('suppresses an obsolete voice before playback while preserving the acquired question', async () => {
    const h = setup(); h.controller.start(config, false); h.feed(10, true); h.feed(25)
    h.replies[0].resolve(decision()); await settle(); h.feed(3)
    h.controller.addMaterial(material)
    expect(h.plays[0].signal.aborted).toBe(true)
    expect(h.plays[0].start()).toBe(false)
    h.plays[0].done.resolve(); await settle(); h.feed(1)
    expect(h.requests[1].materials).toEqual([material])
    expect(h.controller.snapshot.turns).toBe(0)
    expect(h.controller.snapshot.history.map((item) => item.role)).toEqual(['interlocutor'])
  })

  it('lets active speech finish and then analyzes newly added material against the last question', async () => {
    const h = setup(); h.controller.start(config, false); h.feed(10, true); h.feed(25)
    h.replies[0].resolve(decision()); await settle(); h.feed(3); h.plays[0].start()
    h.controller.addMaterial(material)
    expect(h.plays[0].signal.aborted).toBe(false)
    expect(h.controller.snapshot.phase).toBe('speaking')
    h.plays[0].done.resolve(); await settle()
    expect(h.controller.canRespond).toBe(true)
    h.controller.respondNow()
    expect(h.requests[1].visualOnly).toBe(true)
    expect(h.requests[1].audioPcm).toBeUndefined()
    expect(h.requests[1].history[0].text).toBe('Come affronti il debugging?')
    h.replies[1].resolve({ ...decision('Il frammento ha un errore.'), transcript: '' }); await settle(); h.feed(3)
    expect(h.plays[1].start()).toBe(true)
    expect(h.controller.snapshot.history.filter((item) => item.role === 'interlocutor')).toHaveLength(1)
  })

  it('removes obsolete material from the next request and validates limits before changing context', () => {
    const h = setup(); h.controller.addMaterial(material)
    expect(() => h.controller.addMaterial(material)).toThrow('duplicato')
    h.controller.removeMaterial(material.id); h.controller.start(config, false); h.feed(10, true); h.feed(25)
    expect(h.requests[0].materials).toBeUndefined()
  })

  it('does not overflow a long question with silence while waiting for reasoning or voice', async () => {
    const h = setup(); h.controller.start(config, false)
    h.feed(1150, true); h.feed(25)
    expect(h.controller.snapshot.phase).toBe('thinking')
    h.feed(300)
    expect(h.controller.snapshot.phase).toBe('thinking')
    h.replies[0].resolve(decision()); await settle(); h.feed(3)
    expect(h.plays).toHaveLength(1)
    h.feed(400)
    expect(h.controller.snapshot.phase).toBe('preparing-voice')
    expect(h.plays[0].start()).toBe(true)
  })

  it('lets a slow decision for a long question complete after the old 35 second timeout', async () => {
    const h = setup(); h.controller.start(config, false)
    h.feed(600, true); h.feed(25); h.feed(360)
    expect(h.controller.snapshot.phase).toBe('thinking')
    h.replies[0].resolve(decision()); await settle(); h.feed(3)
    expect(h.plays[0].start()).toBe(true)
  })

  it('rechecks a wait decision once after continued silence, without waiting for new speech', async () => {
    const h = setup(); h.controller.start(config, false)
    h.feed(100, true); h.feed(25)
    h.replies[0].resolve({ ...decision(), action: 'wait', text: '' }); await settle()
    h.feed(80)
    expect(h.requests).toHaveLength(2)
    expect(h.requests[1].endOfTurn).toBe(true)
    expect(h.requests[1].audioPcm!.length).toBe(h.requests[0].audioPcm!.length)
    h.replies[1].resolve({ ...decision(), action: 'wait', text: '' }); await settle()
    h.feed(100); expect(h.requests).toHaveLength(2)
  })

  it('records a three minute interviewer turn and responds when it ends', async () => {
    const h = setup(); h.controller.start(config, false)
    h.feed(1800, true); h.feed(25)
    expect(h.requests).toHaveLength(1)
    expect(h.requests[0].audioPcm!.length).toBe(1800 * 3200)
    h.replies[0].resolve(decision()); await settle(); h.feed(3)
    expect(h.plays[0].start()).toBe(true)
  })

  it('manual response reuses the buffered question and cannot overlap another decision', async () => {
    const h = setup(); h.controller.start(config, false)
    expect(h.controller.canRespond).toBe(false)
    h.controller.respondNow(); expect(h.requests).toHaveLength(0)
    h.feed(10, true); h.feed(3)
    expect(h.controller.canRespond).toBe(true)
    h.controller.respondNow(); h.controller.respondNow()
    expect(h.requests).toHaveLength(1)
    expect(h.requests[0].endOfTurn).toBe(true)
    h.replies[0].resolve(decision()); await settle(); h.feed(22)
    expect(h.plays[0].start()).toBe(true)
  })

  it('retains an unanswered question across provider timeout and retries once without pausing', async () => {
    const h = setup(); h.controller.start(config, false)
    h.feed(100, true); h.feed(25)
    const first = h.requests[0].audioPcm!
    h.feed(410)
    expect(h.controller.snapshot.phase).toBe('listening')
    expect(h.signals[0].aborted).toBe(true)
    h.feed(50)
    expect(h.requests).toHaveLength(2)
    expect(h.requests[1].endOfTurn).toBe(true)
    expect(h.requests[1].audioPcm!.length).toBe(first.length)
    expect(h.requests[1].audioPcm!.every((byte, index) => byte === first[index])).toBe(true)
    h.replies[1].resolve(decision()); await settle(); h.feed(3)
    expect(h.plays[0].start()).toBe(true)
  })

  it('does not repeatedly analyze silence when Qwen found no actual speech', async () => {
    const h = setup(); h.controller.start(config, false)
    h.feed(5, true); h.feed(25)
    h.replies[0].resolve({ ...decision(), action: 'wait', text: '', transcript: '' }); await settle()
    h.feed(100)
    expect(h.requests).toHaveLength(1)
    expect(h.controller.canRespond).toBe(false)
  })

  it('listens first and generates a free response without any prepared line', async () => {
    const h = setup(); h.controller.start(config, false)
    expect(h.requests).toHaveLength(0)
    h.feed(8, true); h.feed(25)
    expect(h.requests).toHaveLength(1)
    expect(h.requests[0].audioPcm?.length).toBeGreaterThan(3200)
    expect(h.requests[0].profile.context).toBe('Sviluppo')
    h.replies[0].resolve(decision()); await settle(); h.feed(3)
    expect(h.plays).toHaveLength(1)
    expect(h.controller.snapshot.history.map((item) => item.role)).toEqual(['interlocutor'])
    expect(h.plays[0].start()).toBe(true)
    expect(h.controller.snapshot.history.map((item) => item.role)).toEqual(['interlocutor', 'neb'])
    h.plays[0].done.resolve(); await settle()
    expect(h.controller.snapshot.phase).toBe('listening')
    h.feed(4, true); h.feed(25)
    expect(h.requests[1].history).toHaveLength(2)
  })

  it('generates an opening and yields if the interlocutor starts talking', async () => {
    const h = setup(); h.controller.start(config, true)
    expect(h.requests[0].opening).toBe(true)
    h.feed(2, true)
    expect(h.signals[0].aborted).toBe(true)
    h.replies[0].resolve({ ...decision(), transcript: '' }); await settle(); h.feed(25)
    expect(h.plays).toHaveLength(0)
    expect(h.controller.snapshot.costUsd).toBe(0.01)
    expect(h.requests[1].opening).not.toBe(true)
  })

  it('retains incomplete audio but does not repeatedly analyze silence', async () => {
    const h = setup(); h.controller.start(config, false); h.feed(4, true); h.feed(25)
    const previousBytes = h.requests[0].audioPcm!.length
    h.replies[0].resolve({ ...decision(), action: 'wait', text: '', transcript: 'Ehm, io...' }); await settle()
    h.feed(30); expect(h.requests).toHaveLength(1)
    h.feed(5, true); h.feed(25)
    expect(h.requests[1].audioPcm!.length).toBeGreaterThan(previousBytes)
    expect(h.controller.snapshot.history).toHaveLength(1)
  })

  it('invalidates a pending response when speech resumes', async () => {
    const h = setup(); h.controller.start(config, false); h.feed(4, true); h.feed(25)
    h.feed(2, true); expect(h.signals[0].aborted).toBe(true)
    h.replies[0].resolve(decision()); await settle(); h.feed(25)
    expect(h.plays).toHaveLength(0)
    expect(h.requests).toHaveLength(2)
  })

  it('marks interrupted speech partial and preserves it in the next reasoning context', async () => {
    const h = setup(); h.controller.start(config, false); h.feed(4, true); h.feed(25)
    h.replies[0].resolve(decision()); await settle(); h.feed(3); h.plays[0].start()
    h.feed(12, true)
    expect(h.plays[0].signal.aborted).toBe(true)
    expect(h.controller.snapshot.history.at(-1)?.partial).toBe(true)
    expect(h.controller.snapshot.phase).toBe('listening')
    h.plays[0].done.resolve(); await settle(); h.feed(25)
    expect(h.requests[1].history.at(-1)?.partial).toBe(true)
  })

  it('ignores short backchannels while NEB speaks', async () => {
    const h = setup(); h.controller.start(config, false); h.feed(4, true); h.feed(25)
    h.replies[0].resolve(decision()); await settle(); h.feed(3); h.plays[0].start()
    h.feed(3, true); h.feed(5)
    expect(h.plays[0].signal.aborted).toBe(false)
    h.plays[0].done.resolve(); await settle(); h.feed(30)
    expect(h.requests).toHaveLength(1)
  })

  it('stop suppresses late reasoning and late playback callbacks while retaining observed cost', async () => {
    const h = setup(); h.controller.start(config, true); h.controller.stop()
    h.replies[0].resolve({ ...decision(), transcript: '' }); await settle(); h.feed(40)
    expect(h.controller.snapshot.phase).toBe('stopped'); expect(h.plays).toHaveLength(0)
    expect(h.controller.snapshot.costUsd).toBe(0.01)
    const second = setup(); second.controller.start(config, true)
    second.replies[0].resolve({ ...decision(), transcript: '' }); await settle(); second.feed(3)
    second.controller.stop(); expect(second.plays[0].start()).toBe(false)
    second.plays[0].done.resolve(); await settle(); expect(second.controller.snapshot.history).toHaveLength(0)
  })

  it('pause and resume never replay an interrupted response', async () => {
    const h = setup(); h.controller.start(config, true)
    h.replies[0].resolve({ ...decision(), transcript: '' }); await settle(); h.feed(3); h.plays[0].start()
    h.controller.pause(); h.controller.resume(); h.feed(30)
    expect(h.plays).toHaveLength(1); expect(h.controller.snapshot.phase).toBe('listening')
    expect(h.controller.snapshot.history[0].partial).toBe(true)
  })

  it('pauses on packet loss instead of interpreting missing audio as silence', () => {
    const h = setup(); h.controller.start(config, false); h.feed(5, true); h.advance(5100)
    expect(h.controller.snapshot.phase).toBe('paused'); expect(h.requests).toHaveLength(0)
  })

  it('plays valid decisions with missing cost, marks accounting partial and permits pause/resume', async () => {
    const h = setup(); h.controller.start(config, true)
    h.replies[0].resolve({ ...decision(), transcript: '', costUsd: null }); await settle()
    expect(h.controller.snapshot.phase).toBe('ready'); expect(h.controller.snapshot.costKnown).toBe(false)
    expect(h.controller.snapshot.costUsd).toBe(0)
    expect(h.controller.snapshot.log.some((event) => event.kind === 'accounting')).toBe(true)
    h.feed(3); expect(h.plays[0].start()).toBe(true)
    h.plays[0].done.resolve(); await settle()
    h.controller.pause(); h.controller.resume()
    expect(h.controller.snapshot.phase).toBe('listening')
    h.feed(4, true); h.feed(25)
    h.replies[1].resolve(decision()); await settle()
    expect(h.controller.snapshot.costUsd).toBe(0.01)
    expect(h.controller.snapshot.costKnown).toBe(false)
  })

  it('keeps provider failure visible and allows recovery when no cost was reported', async () => {
    const h = setup(); h.controller.start(config, true)
    h.replies[0].resolve({ ...decision(), action: 'pause', text: '', transcript: '', reason: 'Qwen timeout (35 secondi).', costUsd: null }); await settle()
    expect(h.controller.snapshot.phase).toBe('paused')
    expect(h.controller.snapshot.message).toBe('Qwen timeout (35 secondi).')
    h.controller.resume(); expect(h.controller.snapshot.phase).toBe('listening')
    expect(h.plays).toHaveLength(0)
  })

  it('still enforces observed budget when some other requests have unknown cost', async () => {
    const h = setup(); h.controller.start(config, true, { maxCostUsd: 0.005 })
    h.replies[0].resolve({ ...decision(), action: 'pause', text: '', transcript: '', costUsd: null }); await settle()
    h.controller.resume(); h.feed(4, true); h.feed(25)
    h.replies[1].resolve(decision()); await settle()
    expect(h.controller.snapshot.phase).toBe('paused')
    expect(h.controller.snapshot.message).toContain('Limite di costo')
    h.controller.resume(); expect(h.controller.snapshot.phase).toBe('paused')
  })

  it('honors cost, turn and session duration limits', async () => {
    const h = setup(); h.controller.start(config, true, { maxCostUsd: 0.005 })
    h.replies[0].resolve({ ...decision(), transcript: '' }); await settle(); expect(h.plays).toHaveLength(0)
    const turns = setup(); turns.controller.start(config, true, { maxTurns: 1 })
    turns.replies[0].resolve({ ...decision(), transcript: '' }); await settle(); turns.feed(3); turns.plays[0].start(); turns.plays[0].done.resolve(); await settle()
    expect(turns.controller.snapshot.phase).toBe('paused')
    const duration = setup(); duration.controller.start(config, false, { maxDurationMs: 500 }); duration.feed(5)
    expect(duration.controller.snapshot.phase).toBe('paused')
  })

  it('allows the final permitted turn to finish before enforcing the turn limit', async () => {
    const h = setup(); h.controller.start(config, true, { maxTurns: 1 })
    h.replies[0].resolve({ ...decision(), transcript: '' }); await settle(); h.feed(3); h.plays[0].start()
    h.feed(10)
    expect(h.controller.snapshot.phase).toBe('speaking')
    expect(h.plays[0].signal.aborted).toBe(false)
    h.plays[0].done.resolve(); await settle()
    expect(h.controller.snapshot.phase).toBe('paused')
    expect(h.controller.snapshot.history[0].partial).not.toBe(true)
  })

  it('lets a reply already playing finish when the time limit arrives, then names the scenario limit', async () => {
    const guided = { ...config, s2s: { plan: 'Piano', subject: 'A' as const, targetMinutes: 3, targetTurns: 4 } }
    const h = setup(); h.controller.start(guided, true, { maxDurationMs: 60000 })
    h.replies[0].resolve({ ...decision(), transcript: '' }); await settle(); h.feed(3); h.plays[0].start()
    h.jump(61000); h.feed(5)
    expect(h.controller.snapshot.phase).toBe('speaking')
    expect(h.plays[0].signal.aborted).toBe(false)
    h.plays[0].done.resolve(); await settle()
    expect(h.controller.snapshot.phase).toBe('paused')
    expect(h.controller.snapshot.message).toContain('Durata massima dello scenario')
    expect(h.controller.snapshot.history[0].partial).not.toBe(true)
  })

  it('yields to the other speaker only after the configured overlap', async () => {
    const h = setup(); h.controller.start(config, true, { interruptMs: 2000 })
    h.replies[0].resolve({ ...decision(), transcript: '' }); await settle(); h.feed(3); h.plays[0].start()
    h.feed(15, true)
    expect(h.controller.snapshot.phase).toBe('speaking')
    h.feed(6, true)
    expect(h.controller.snapshot.phase).toBe('listening'); expect(h.plays[0].signal.aborted).toBe(true)
  })

  it('speaks a typed line word for word over the other speaker and keeps what they said before it', async () => {
    const h = setup(); h.controller.start({ ...config, speaker: { vocalTags: false, gender: 'F' } }, false); h.feed(10, true)
    h.controller.sayNow('Aspetta, sono confuso: riassumi in breve.')
    expect(h.plays[0].text).toBe('Aspetta, sono confusa: riassumi in breve.')
    expect(h.requests[0]).toMatchObject({ manualText: 'Aspetta, sono confusa: riassumi in breve.' })
    expect(h.requests[0].audioPcm?.length).toBeGreaterThan(0)
    h.feed(5, true)
    expect(h.controller.snapshot.phase).toBe('preparing-voice')
    expect(h.plays[0].start()).toBe(true)
    h.feed(30, true)
    expect(h.controller.snapshot.phase).toBe('speaking'); expect(h.plays[0].signal.aborted).toBe(false)
    h.replies[0].resolve({ action: 'speak', transcript: 'Allora, per la pasta ti servono', text: '', reason: 'Battuta scritta', costUsd: 0.001, qwenMs: 0 }); await settle()
    expect(h.controller.snapshot.history.map(({ role, text, partial, manual }) => ({ role, text, partial, manual }))).toEqual([
      { role: 'interlocutor', text: 'Allora, per la pasta ti servono', partial: true, manual: undefined },
      { role: 'neb', text: 'Aspetta, sono confusa: riassumi in breve.', partial: undefined, manual: true }
    ])
    h.plays[0].done.resolve(); await settle()
    expect(h.controller.snapshot.phase).toBe('listening')
  })

  it('holds automatic turns during composition and reads exact words without correcting gender', async () => {
    const h = setup()
    h.controller.start({ ...config, speaker: { vocalTags: false, gender: 'F' } }, true)
    h.replies[0].resolve({ ...decision(), transcript: '' }); await settle(); h.feed(2)
    expect(h.plays[0].start()).toBe(true)
    h.controller.beginManual()
    expect(h.plays[0].signal.aborted).toBe(true)
    expect(h.controller.snapshot.history[0].partial).toBe(true)
    h.feed(5, true); h.feed(25)
    expect(h.requests).toHaveLength(1)
    await h.controller.submitManual('Sono confuso.')
    expect(h.plays[1].text).toBe('Sono confuso.')
    expect(h.plays[1].start()).toBe(true)
    h.plays[1].done.resolve(); await settle()
    expect(h.controller.snapshot.phase).toBe('listening')
    expect(h.controller.snapshot.history.at(-1)).toMatchObject({ manual: true, text: 'Sono confuso.' })
  })

  it('uses the requested language for one rewrite and never speaks the instruction', async () => {
    const h = setup(); h.controller.start(config, false)
    h.controller.beginManual()
    const writing = h.controller.submitManual('Chiedi un minuto', 'en')
    expect(h.requests[0]).toMatchObject({ rewriteText: 'Chiedi un minuto', profile: { language: 'en' } })
    expect(h.plays).toHaveLength(0)
    h.replies[0].resolve({ ...decision('Could I have a minute?'), transcript: '' })
    await writing
    expect(h.controller.snapshot.costUsd).toBe(0.01)
    expect(h.plays[0].text).toBe('Could I have a minute?')
    h.plays[0].start(); h.plays[0].done.resolve(); await settle()
    h.feed(4, true); h.feed(15)
    expect(h.requests[1].profile.language).toBe('it')
    expect(h.requests[1].history).toEqual([{ role: 'neb', text: 'Could I have a minute?' }])
  })

  it('keeps composition available on failure and discards a late rewrite after Stop', async () => {
    const h = setup(); h.controller.start(config, false)
    h.controller.beginManual()
    const writing = h.controller.submitManual('Chiedi un minuto', 'en')
    h.replies[0].resolve({ ...decision(), action: 'pause', text: '', reason: 'Errore temporaneo' })
    await expect(writing).rejects.toThrow('Errore temporaneo')
    expect(h.controller.snapshot.composing).toBe(true)
    const retry = h.controller.submitManual('Chiedi un minuto', 'en')
    h.controller.stop()
    h.replies[1].resolve(decision('Could I have a minute?')); await retry
    expect(h.plays).toHaveLength(0)
    expect(h.controller.snapshot.phase).toBe('stopped')
    expect(h.controller.snapshot.composing).toBeFalsy()
  })

  it('cancels a late rewrite and resumes automatic answers to the pending question', async () => {
    const h = setup(); h.controller.start(config, false)
    h.feed(5, true); h.feed(15)
    h.controller.beginManual()
    expect(h.signals[0].aborted).toBe(true)
    const writing = h.controller.submitManual('Chiedi un minuto', 'en')
    h.controller.cancelManual()
    expect(h.signals[1].aborted).toBe(true)
    h.replies[1].resolve(decision('Too late.')); await writing
    h.feed(1)
    expect(h.requests[2].audioPcm).toBeDefined()
    expect(h.plays).toHaveLength(0)
  })

  it('sends the session voice to every turn, so gender and vocal tags reach Qwen', () => {
    const h = setup(); h.controller.start({ ...config, speaker: { vocalTags: true, gender: 'F' } }, true)
    expect(h.requests[0].speaker).toEqual({ vocalTags: true, gender: 'F' })
  })

  it('answers at once while the other speaker is still talking, keeping the floor until done', async () => {
    const h = setup(); h.controller.start(config, false); h.feed(10, true)
    expect(h.controller.canRespond).toBe(true)
    h.controller.respondNow()
    expect(h.requests[0]).toMatchObject({ endOfTurn: true, interrupting: true })
    h.feed(5, true)
    expect(h.signals[0].aborted).toBe(false)
    h.replies[0].resolve(decision()); await settle(); h.feed(1, true)
    expect(h.plays).toHaveLength(1)
    expect(h.plays[0].start()).toBe(true)
    expect(h.controller.snapshot.history[0]).toMatchObject({ role: 'interlocutor', partial: true })
    h.feed(30, true)
    expect(h.controller.snapshot.phase).toBe('speaking'); expect(h.plays[0].signal.aborted).toBe(false)
    h.plays[0].done.resolve(); await settle()
    expect(h.controller.snapshot.phase).toBe('listening')
  })

  it('starts a reply already in preparation without waiting for silence', async () => {
    const h = setup(); h.controller.start(config, false); h.feed(10, true); h.feed(15)
    expect(h.controller.canRespond).toBe(true)
    h.controller.respondNow()
    expect(h.requests).toHaveLength(1); expect(h.controller.canRespond).toBe(false)
    h.feed(5, true)
    expect(h.signals[0].aborted).toBe(false)
    h.replies[0].resolve(decision()); await settle(); h.feed(1, true)
    expect(h.plays).toHaveLength(1)
    expect(h.controller.snapshot.history[0].partial).toBeUndefined()
  })

  it('waits for the reply to end on Termina and keeps it in the record', async () => {
    const h = setup(); h.controller.start(config, false)
    await h.controller.finishAfterReply()
    h.feed(10, true)
    let closed = false; void h.controller.finishAfterReply().then(() => { closed = true })
    expect(h.controller.snapshot.message).toContain('Chiusura')
    h.feed(10, true)
    expect(h.requests).toHaveLength(0)
    h.feed(15)
    expect(h.requests[0]).toMatchObject({ transcribeOnly: true }); expect(h.requests[0].audioPcm!.length).toBeGreaterThan(0)
    h.replies[0].resolve({ action: 'wait', transcript: 'Ecco il riepilogo finale.', text: '', reason: 'Trascrizione', costUsd: 0.001, qwenMs: 0 }); await settle()
    expect(closed).toBe(true)
    expect(h.controller.snapshot.phase).toBe('completed')
    expect(h.controller.snapshot.history.at(-1)).toMatchObject({ role: 'interlocutor', text: 'Ecco il riepilogo finale.' })
    expect(h.controller.snapshot.history.at(-1)?.partial).toBeUndefined()
  })

  it('lets a guided reply run past the time limit, transcribes it, then pauses', async () => {
    const guided = { ...config, s2s: { plan: 'Piano', subject: 'A' as const, targetMinutes: 3, targetTurns: 4 } }
    const h = setup(); h.controller.start(guided, false, { maxDurationMs: 60000 }); h.feed(5, true); h.jump(61000); h.feed(5, true)
    expect(h.controller.snapshot.phase).toBe('listening'); expect(h.controller.snapshot.message).toContain('Attendo la fine')
    h.feed(15)
    expect(h.requests.at(-1)).toMatchObject({ transcribeOnly: true })
    h.replies.at(-1)!.resolve({ action: 'wait', transcript: 'Ultime parole del modello.', text: '', reason: 'Trascrizione', costUsd: 0, qwenMs: 0 }); await settle()
    expect(h.controller.snapshot.phase).toBe('paused'); expect(h.controller.snapshot.message).toContain('Durata massima')
    expect(h.controller.snapshot.history.at(-1)?.text).toBe('Ultime parole del modello.')
  })

  it('transcribes a long reply in pieces and sends only the tail at the end', async () => {
    const h = setup({ transcribe: true }); h.controller.start(config, false)
    h.feed(125, true); h.feed(3)
    expect(h.transcriptions).toHaveLength(1); expect(h.transcriptions[0].transcribeOnly).toBe(true)
    h.feed(20, true); h.feed(15)
    expect(h.requests).toHaveLength(0)
    h.transcribed[0].resolve({ action: 'wait', transcript: 'Prima parte.', text: '', reason: 'Trascrizione', costUsd: 0.001, qwenMs: 0 }); await settle()
    expect(h.requests[0]).toMatchObject({ heardBefore: 'Prima parte.' })
    expect(h.requests[0].audioPcm!.length).toBeLessThan(40 * 3200)
    h.replies[0].resolve(decision()); await settle()
    expect(h.controller.snapshot.history[0].text).toBe('Prima parte. Come affronti il debugging?')
  })

  it('answers from the pieces alone when the turn ends right after one, and falls back to the whole reply', async () => {
    const known = setup({ transcribe: true }); known.controller.start(config, false)
    known.feed(125, true); known.feed(15)
    known.transcribed[0].resolve({ action: 'wait', transcript: 'Tutto qui.', text: '', reason: 'Trascrizione', costUsd: 0, qwenMs: 0 }); await settle()
    expect(known.requests[0]).toMatchObject({ transcript: 'Tutto qui.' }); expect(known.requests[0].audioPcm).toBeUndefined()
    const failed = setup({ transcribe: true }); failed.controller.start(config, false)
    failed.feed(125, true); failed.feed(3); failed.feed(20, true); failed.feed(15)
    failed.transcribed[0].resolve({ action: 'wait', transcript: '', text: '', reason: 'Errore', retryable: true, costUsd: null, qwenMs: 0 }); await settle()
    expect(failed.requests[0].heardBefore).toBeUndefined(); expect(failed.requests[0].audioPcm!.length).toBeGreaterThan(140 * 3200)
  })

  it('sends short spoken tails after a transcribed chunk', async () => {
    const h = setup({ transcribe: true }); h.controller.start(config, false)
    h.feed(125, true); h.feed(3); h.feed(3, true); h.feed(15)
    h.transcribed[0].resolve({ ...decision(), action: 'wait', text: '', transcript: 'You would add an index.' }); await settle()
    expect(h.requests[0]).toMatchObject({ heardBefore: 'You would add an index.' })
    expect(h.requests[0].audioPcm).toHaveLength(6 * 3200)
  })

  it('records when NEB stops speaking and freezes the clock while paused', async () => {
    const h = setup(); h.controller.start(config, true)
    h.replies[0].resolve({ ...decision(), transcript: '' }); await settle(); h.feed(3); h.plays[0].start(); h.jump(2000); h.plays[0].done.resolve(); await settle()
    const line = h.controller.snapshot.history[0]
    expect(line.endMs! - line.atMs).toBe(2000)
    h.controller.pause(); const stoppedAt = h.controller.snapshot.stoppedAt!
    h.jump(60000)
    expect(liveElapsedMs(h.controller.snapshot, Number.MAX_SAFE_INTEGER)).toBe(stoppedAt - h.controller.snapshot.startedAt)
    h.controller.resume()
    expect(h.controller.snapshot.stoppedAt).toBeNull()
  })

  it('drops a reply in preparation when the user types a line', async () => {
    const h = setup(); h.controller.start(config, false); h.feed(10, true); h.feed(15)
    expect(h.requests).toHaveLength(1)
    h.controller.sayNow('Torniamo al punto, per favore.')
    expect(h.signals[0].aborted).toBe(true)
    expect(h.requests[1].manualText).toBe('Torniamo al punto, per favore.')
    h.replies[0].resolve(decision()); await settle()
    expect(h.plays).toHaveLength(1); expect(h.plays[0].text).toBe('Torniamo al punto, per favore.')
    h.controller.stop(); h.controller.sayNow('Ancora')
    expect(h.plays).toHaveLength(1)
  })

  it('freezes the session profile and rejects invalid session limits', () => {
    const h = setup(); const copy = structuredClone(config); h.controller.start(copy, true); copy.profiles[0].context = 'Mutated'
    expect(h.requests[0].profile.context).toBe('Sviluppo')
    expect(() => setup().controller.start(config, false, { silenceMs: Number.NaN })).toThrow()
    expect(() => setup().controller.start(config, false, { silenceMs: 900 })).toThrow()
    // The "Istantanea · 1 secondo" option must be accepted.
    expect(() => setup().controller.start(config, false, { silenceMs: 1000 })).not.toThrow()
  })

  it('new conversation clears history and costs and ignores a late response from the previous session', async () => {
    const h = setup(); h.controller.start(config, true)
    h.controller.reset()
    expect(h.signals[0].aborted).toBe(true)
    expect(h.controller.locked).toBe(false)
    expect(h.controller.snapshot).toMatchObject({ phase: 'idle', history: [], log: [], turns: 0, costUsd: 0, level: 0, startedAt: 0 })
    h.controller.start(config, true)
    expect(h.requests[1].history).toEqual([])
    h.replies[0].resolve({ ...decision('Vecchia risposta.'), transcript: '' }); await settle()
    expect(h.controller.snapshot.costUsd).toBe(0)
    expect(h.controller.snapshot.log.map((item) => item.kind)).toEqual(['session', 'reasoning-start'])
    expect(h.controller.snapshot.phase).toBe('thinking')
    h.replies[1].resolve({ ...decision('Nuova risposta.'), transcript: '' }); await settle(); h.feed(3)
    expect(h.plays.map((play) => play.text)).toEqual(['Nuova risposta.'])
  })

  it('new conversation stops playback and an obsolete playback callback cannot repopulate the transcript', async () => {
    const h = setup(); h.controller.start(config, true)
    h.replies[0].resolve({ ...decision(), transcript: '' }); await settle(); h.feed(3); h.plays[0].start()
    expect(h.controller.snapshot.history).toHaveLength(1)
    h.controller.reset()
    expect(h.plays[0].signal.aborted).toBe(true)
    expect(h.plays[0].start()).toBe(false)
    h.plays[0].done.resolve(); await settle()
    expect(h.controller.snapshot).toMatchObject({ phase: 'idle', history: [], log: [], turns: 0, nextText: '' })
  })

  it('sends the complete speech with only 300ms of trailing silence to Qwen', () => {
    const h = setup(); h.controller.start(config, false)
    h.feed(4, true); h.feed(25)
    const audio = h.requests[0].audioPcm!
    expect(audio.length).toBe(7 * 3200)
    expect(audio.slice(0, 4 * 3200).some((byte) => byte !== 0)).toBe(true)
    expect(audio.slice(4 * 3200).every((byte) => byte === 0)).toBe(true)
  })

  it('uses the selected silence duration and still invalidates a rapid response when speech resumes', async () => {
    const h = setup(); h.controller.start(config, false, { silenceMs: 1500 })
    h.feed(4, true); h.feed(14)
    expect(h.requests).toHaveLength(0)
    h.feed(1)
    expect(h.requests).toHaveLength(1)
    h.feed(2, true)
    expect(h.signals[0].aborted).toBe(true)
    h.replies[0].resolve(decision()); await settle()
    expect(h.plays).toHaveLength(0)
  })

  it('keeps a 30 minute interview active with saved 45 minute limits and pauses at the selected duration', () => {
    const h = setup()
    h.controller.start({ ...config, limits: { durationMinutes: 45, maxTurns: 100, maxCostUsd: 1 } }, false, { responseTimeoutMs: 60 * 60000 })
    h.jump(30 * 60000); h.feed(1)
    expect(h.controller.snapshot.phase).toBe('listening')
    expect(h.controller.limits).toEqual({ durationMinutes: 45, maxTurns: 100, maxCostUsd: 1 })
    h.jump(15 * 60000); h.feed(1)
    expect(h.controller.snapshot.phase).toBe('paused')
    expect(h.controller.snapshot.message).toContain('Limite di durata')
  })

  it('extends a reached turn limit while paused without clearing history or replaying the last answer', async () => {
    const h = setup(); h.controller.start(config, true, { maxTurns: 1 })
    h.replies[0].resolve({ ...decision(), transcript: '' }); await settle(); h.feed(3); h.plays[0].start(); h.plays[0].done.resolve(); await settle()
    const history = [...h.controller.snapshot.history]
    expect(h.controller.snapshot.phase).toBe('paused')
    h.controller.updateLimits({ durationMinutes: 45, maxTurns: 100, maxCostUsd: 1 })
    h.controller.resume(); h.feed(5)
    expect(h.controller.snapshot.phase).toBe('listening')
    expect(h.controller.snapshot.history).toEqual(history)
    expect(h.controller.snapshot.turns).toBe(1)
    expect(h.controller.snapshot.costUsd).toBe(0.01)
    expect(h.plays).toHaveLength(1)
  })

  it('extends an expired duration without restarting its clock and requires pause to edit limits', () => {
    const h = setup(); h.controller.start(config, false, { responseTimeoutMs: 60 * 60000 })
    expect(() => h.controller.updateLimits({ durationMinutes: 45, maxTurns: 100, maxCostUsd: 1 })).toThrow('pausa')
    h.jump(21 * 60000); h.feed(1)
    expect(h.controller.snapshot.phase).toBe('paused')
    h.controller.updateLimits({ durationMinutes: 45, maxTurns: 100, maxCostUsd: 1 }); h.controller.resume()
    expect(h.controller.snapshot.phase).toBe('listening')
    expect(h.controller.snapshot.startedAt).toBe(0)
    h.jump(24 * 60000); h.feed(1)
    expect(h.controller.snapshot.phase).toBe('paused')
  })
})

describe('NEB Live streamed replies', () => {
  function streaming() {
    let now = 0
    const texts: ((event: LiveTextEvent) => void)[] = [], replies: ReturnType<typeof deferred<LiveDecision>>[] = []
    const plays: { segments: string[]; signal: AbortSignal; start: () => boolean; done: ReturnType<typeof deferred<void>> }[] = []
    const controller = new LiveController({ now: () => now, changed: () => undefined,
      decide: (_request, _signal, onText) => { texts.push(onText); const next = deferred<LiveDecision>(); replies.push(next); return next.promise },
      speak: () => Promise.reject(new Error('Whole-reply speech is not expected while streaming.')),
      speakSegments: async (segments, signal, start) => {
        const play = { segments: [] as string[], signal, start, done: deferred<void>() }
        plays.push(play)
        for await (const segment of segments) play.segments.push(segment)
        return play.done.promise
      }
    })
    const feed = (count: number, voice = false) => { for (let i = 0; i < count; i++) { now += 100; controller.feed(frame(voice)); controller.tick() } }
    return { controller, texts, replies, plays, feed }
  }

  it('starts the voice on the first sentence and ends the turn with the full streamed reply', async () => {
    const h = streaming(); h.controller.start(config, false); h.feed(10, true); h.feed(15)
    h.texts[0]({ transcript: 'Come affronti il debugging?' })
    h.texts[0]({ segment: 'Partirei dai log.' }); await settle()
    expect(h.controller.snapshot.phase).toBe('preparing-voice')
    expect(h.plays).toHaveLength(1)
    expect(h.plays[0].start()).toBe(true)
    h.texts[0]({ segment: 'Poi un caso riproducibile.' }); await settle()
    expect(h.controller.snapshot.history.map(item => [item.role, item.text])).toEqual([['interlocutor', 'Come affronti il debugging?'], ['neb', 'Partirei dai log. Poi un caso riproducibile.']])
    h.replies[0].resolve(decision('Partirei dai log. Poi un caso riproducibile. Fine.')); await settle()
    expect(h.plays[0].segments).toEqual(['Partirei dai log.', 'Poi un caso riproducibile.', 'Fine.'])
    expect(h.controller.snapshot.phase).toBe('speaking')
    h.plays[0].done.resolve(); await settle()
    expect(h.controller.snapshot.phase).toBe('listening')
    expect(h.controller.snapshot.history.at(-1)).toMatchObject({ role: 'neb', text: 'Partirei dai log. Poi un caso riproducibile. Fine.' })
    expect(h.controller.snapshot.turns).toBe(1)
    expect(h.controller.snapshot.log.find(item => item.kind === 'turn-response')?.breakdown).toMatchObject({ qwenMs: 0 })
  })

  it('cancels both Qwen and the voice when the interlocutor speaks again before playback', async () => {
    const h = streaming(); h.controller.start(config, false); h.feed(10, true); h.feed(15)
    h.texts[0]({ transcript: 'Domanda?' }); h.texts[0]({ segment: 'Una risposta iniziale.' }); await settle()
    h.feed(3, true)
    expect(h.controller.snapshot.phase).toBe('listening')
    expect(h.plays[0].signal.aborted).toBe(true)
    h.texts[0]({ segment: 'Frase obsoleta.' })
    expect(h.plays[0].segments).toEqual(['Una risposta iniziale.'])
  })

  it('revisits the buffered question if an isolated audio peak blocks the start of playback', async () => {
    const h = streaming(); h.controller.start(config, false); h.feed(10, true); h.feed(15)
    h.texts[0]({ transcript: 'Come affronti il debugging?' })
    h.texts[0]({ segment: 'Partirei dai log.' }); await settle()
    h.feed(1, true)
    expect(h.plays[0].start()).toBe(false)
    expect(h.plays[0].signal.aborted).toBe(true)
    h.feed(15)
    expect(h.replies).toHaveLength(2)
    h.texts[1]({ transcript: 'Come affronti il debugging?' })
    expect(h.plays[0].start()).toBe(false)
    expect(h.controller.snapshot.history.map(item => item.text)).toEqual(['Come affronti il debugging?'])
    h.texts[1]({ segment: 'Partirei dal piano di esecuzione.' }); await settle()
    h.feed(1, true)
    expect(h.plays[1].start()).toBe(false)
    h.feed(30)
    expect(h.replies).toHaveLength(2)
    expect(h.controller.canRespond).toBe(true)
  })

  it('measures a repaired reply that streams without a transcript event, keeping the question first', async () => {
    const h = streaming(); h.controller.start(config, false); h.feed(10, true); h.feed(15)
    h.texts[0]({ segment: 'Risposta dopo la correzione.' }); await settle()
    expect(h.plays[0].start()).toBe(true)
    expect(h.controller.snapshot.log.some(item => item.kind === 'turn-response')).toBe(true)
    h.replies[0].resolve(decision('Risposta dopo la correzione.')); await settle()
    expect(h.controller.snapshot.history.map(item => item.role)).toEqual(['interlocutor', 'neb'])
  })

  it('keeps the question when the streamed voice fails before any audio', async () => {
    const h = streaming(); h.controller.start(config, false); h.feed(10, true); h.feed(15)
    h.texts[0]({ transcript: 'Domanda?' }); h.texts[0]({ segment: 'Una risposta iniziale.' }); await settle()
    h.plays[0].done.reject(new Error('Gemini temporary failure')); h.replies[0].resolve(decision('Una risposta iniziale.')); await settle()
    expect(h.controller.snapshot.phase).toBe('paused')
    expect(h.controller.snapshot.log.some(item => item.kind === 'voice-error')).toBe(true)
  })
})
