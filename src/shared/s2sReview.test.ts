import { describe, expect, it } from 'vitest'
import { newReviewSession, parseReviewRequest, parseReviewSession, targetMinutes, turnRange } from './s2sReview'
import { parseLiveConfig, DEFAULT_LIVE_CONFIG, parseLiveTurnRequest } from './live'

describe('S2S workflow boundaries', () => {
  it('uses midpoint minutes and actual A user turns for B', () => {
    expect(targetMinutes({ minMinutes: 5, maxMinutes: 15 })).toBe(10)
    expect(targetMinutes({ minMinutes: 5, maxMinutes: 8 })).toBe(6.5)
    expect(turnRange(10, 30)).toEqual([7, 13])
    expect(turnRange(2, 30)).toEqual([1, 5])
  })
  it('cannot analyze before both real conversations and plan confirmation', () => {
    const s = newReviewSession()
    expect(() => parseReviewRequest({ requestId: 'a', operation: 'analyze', session: s })).toThrow()
    s.confirmed = true; s.runs.A.finished = true; s.runs.B.finished = true
    expect(() => parseReviewRequest({ requestId: 'a', operation: 'analyze', session: s })).toThrow()
    s.plan = 'Piano confermato'
    for (const model of ['A', 'B'] as const) s.runs[model].history = [{ id: `${model}-user`, role: 'neb', text: 'Ciao', atMs: 0 }, { id: model, role: 'interlocutor', text: 'Ciao', atMs: 1000 }]
    expect(parseReviewRequest({ requestId: 'a', operation: 'analyze', session: s }).operation).toBe('analyze')
  })
  it('rejects malformed uploads, inverted minutes, unbounded notes and invalid turn numbers', () => {
    const s = newReviewSession()
    expect(() => parseReviewSession({ ...s, minMinutes: 20, maxMinutes: 10 })).toThrow()
    expect(() => parseReviewSession({ ...s, notes: 'x'.repeat(40001) })).toThrow()
    s.runs.A.audio.push({ id: '1', name: 'a', format: 'wav', source: 'upload', turn: 0, startMs: null, data: 'AAAA' })
    expect(() => parseReviewSession(s)).toThrow()
    s.runs.A.audio[0].turn = 1; s.runs.A.audio[0].data = 'not base64!'
    expect(() => parseReviewSession(s)).toThrow()
  })
  it('retains guided goals and progress without changing ordinary Live config', () => {
    expect(parseLiveConfig(DEFAULT_LIVE_CONFIG).s2s).toBeUndefined()
    const s2s = { plan: 'Obiettivi condivisi', subject: 'B' as const, targetMinutes: 6.5, targetTurns: 10 }
    expect(parseLiveConfig({ ...DEFAULT_LIVE_CONFIG, s2s }).s2s).toEqual(s2s)
    const request = { requestId: 's2s', profile: DEFAULT_LIVE_CONFIG.profiles[0], background: '', persona: '', history: [], opening: true, s2s: { ...s2s, elapsedSeconds: 0, userTurns: 0 } }
    expect(parseLiveTurnRequest(request).s2s?.targetTurns).toBe(10)
    expect(() => parseLiveTurnRequest({ ...request, s2s: { ...request.s2s, elapsedSeconds: -1 } })).toThrow()
  })
})
