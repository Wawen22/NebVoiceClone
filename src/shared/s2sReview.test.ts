import { describe, expect, it } from 'vitest'
import { applyScenarioExtraction, estimatedTurns, newReviewSession, scenarioNumbersProblem, parseReviewRequest, parseReviewSession, parseScenarioExtraction, targetMinutes, turnRange, type ScenarioExtraction } from './s2sReview'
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

describe('screenshot form filling', () => {
  const fields: ScenarioExtraction = { scenario: 'Comprensione del testo · Italiano', whatToDo: 'Riassumi il brano e chiedi aiuto.', skills: 'Metodo socratico', minMinutes: 5, maxMinutes: 8, targetTurns: null, warnings: [] }
  it('fills visible fields and midpoint, estimating unstated turns from the duration without advancing', () => {
    const session = applyScenarioExtraction(newReviewSession(), fields)
    expect(session).toMatchObject({ stage: 'scenario', scenario: fields.scenario, whatToDo: fields.whatToDo, skills: fields.skills, minMinutes: 5, maxMinutes: 8, targetTurns: 8, confirmed: false })
    expect(targetMinutes(session)).toBe(6.5)
    expect(session.scenarioExtractionWarnings?.join(' ')).toContain('stimati 8 dalla durata')
    expect(applyScenarioExtraction(newReviewSession(), { ...fields, minMinutes: 5, maxMinutes: 5 }).targetTurns).toBe(6)
    expect(applyScenarioExtraction(newReviewSession(), { ...fields, targetTurns: 12 }).targetTurns).toBe(12)
    expect(estimatedTurns({ minMinutes: 1, maxMinutes: 1 })).toBe(3)
  })
  it('names the field to fix instead of saving half-typed numbers', () => {
    expect(scenarioNumbersProblem({ minMinutes: 5, maxMinutes: 5, targetTurns: 6 })).toBe('')
    expect(scenarioNumbersProblem({ minMinutes: 0, maxMinutes: 5, targetTurns: 6 })).toContain('minuti minimi')
    expect(scenarioNumbersProblem({ minMinutes: 5, maxMinutes: 1, targetTurns: 6 })).toContain('minuti massimi')
    expect(scenarioNumbersProblem({ minMinutes: 5, maxMinutes: 8, targetTurns: 0 })).toContain('turni utente')
  })
  it('preserves explicit manual edits including cleared text and durations', () => {
    const original = { ...newReviewSession(), whatToDo: '', minMinutes: 6, maxMinutes: 9, durationSource: 'manual' as const, scenarioOverrides: ['whatToDo', 'minMinutes', 'maxMinutes'] as const }
    const session = applyScenarioExtraction({ ...original, scenarioOverrides: [...original.scenarioOverrides] }, fields)
    expect(session.whatToDo).toBe(''); expect(session.minMinutes).toBe(6); expect(session.maxMinutes).toBe(9)
    expect(session.skills).toBe(fields.skills)
    expect(session.scenarioExtractionWarnings?.join(' ')).toContain('Modifiche manuali mantenute')
  })
  it('protects legacy typed values and can refresh prior automatic values', () => {
    const legacy = newReviewSession(); delete legacy.scenarioOverrides; legacy.whatToDo = 'Istruzione manuale precedente'
    expect(applyScenarioExtraction(legacy, fields).whatToDo).toBe(legacy.whatToDo)
    const auto = applyScenarioExtraction(newReviewSession(), fields)
    expect(applyScenarioExtraction(auto, { ...fields, whatToDo: 'Nuova estrazione' }).whatToDo).toBe('Nuova estrazione')
  })
  it('keeps previous values on unreadable input and refuses invalid provider numbers', () => {
    const empty = { scenario: '', whatToDo: '', skills: '', minMinutes: null, maxMinutes: null, targetTurns: null, warnings: ['Immagine illeggibile'] }
    const session = applyScenarioExtraction(newReviewSession(), parseScenarioExtraction(empty))
    expect(session.minMinutes).toBe(5); expect(session.maxMinutes).toBe(15); expect(session.scenario).toBe('')
    expect(() => parseScenarioExtraction({ ...fields, minMinutes: 15, maxMinutes: 5 })).toThrow()
    expect(() => parseScenarioExtraction({ ...fields, targetTurns: 2.5 })).toThrow()
    expect(() => parseScenarioExtraction({ ...fields, minMinutes: '5' })).toThrow()
    expect(() => parseReviewRequest({ requestId: 'e', operation: 'extract', session: newReviewSession() })).toThrow('screenshot')
  })
  it('does not introduce an inverted duration when only one bound is readable', () => {
    const session = applyScenarioExtraction(newReviewSession(), { ...fields, minMinutes: 20, maxMinutes: null })
    expect(session.minMinutes).toBe(5); expect(session.maxMinutes).toBe(15)
    expect(session.scenarioExtractionWarnings?.join(' ')).toContain('Durata incompleta')
  })
})
