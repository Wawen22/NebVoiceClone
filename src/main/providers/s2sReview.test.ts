import { afterEach, expect, it, vi } from 'vitest'
import { guardReviewEvidence, runS2SReview, S2S_AI_AUTHORIZATION } from './s2sReview'
import { newReviewSession, type ReviewReport } from '../../shared/s2sReview'
import { generateLiveTurn } from './live'
import { DEFAULT_LIVE_CONFIG } from '../../shared/live'

afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs() })
function report(): ReviewReport { return { summary: 'Sintesi', dimensions: ['Overall', 'Audio Quality', 'Conversational Dynamics', 'Naturalness / Engagement / Aesthetics', 'Utility'].map(name => ({ name, choice: 'Both good', reason: 'Prova', evidence: ['A turn 1'] })), taskSuccess: { A: 'Pass', B: 'Pass', reasonA: 'Risponde', reasonB: 'Risponde' }, clusters: [{ model: 'A', label: 'Wrong Accent / Variant', severity: 'Moderate', evidence: ['A turn 1'], reason: 'Accent', needsVerification: false }, { model: 'B', label: 'Interrupted User', severity: 'Major', evidence: ['B turn 2'], reason: 'Overlap', needsVerification: false }], rationale: 'Draft in English', limitations: [], comparability: 'Stessi obiettivi' } }
it('blocks unsupported acoustic comparisons and requires Timeline confirmation', () => {
  const noAudio = guardReviewEvidence(report(), false, false)
  expect(noAudio.dimensions.find(d => d.name === 'Audio Quality')?.choice).toBe('Non verificabile')
  expect(noAudio.clusters).toEqual([])
  const withAudio = guardReviewEvidence(report(), true, true)
  expect(withAudio.dimensions.find(d => d.name === 'Audio Quality')?.choice).toMatch(/^Preliminare/)
  expect(withAudio.clusters[1].needsVerification).toBe(true)
})
it('pronounces the approved shared opening exactly for A/B without another model rewrite', async () => {
  const fetch = vi.fn(); vi.stubGlobal('fetch', fetch)
  const text = 'Ciao, vorrei ragionare su questa domanda senza leggere tutto il brano.'
  for (const subject of ['A', 'B'] as const) {
    const result = await generateLiveTurn({ requestId: `open-${subject}`, opening: true, profile: DEFAULT_LIVE_CONFIG.profiles[0], background: '', persona: '', history: [], s2s: { plan: 'Piano approvato', subject, openingText: text, targetMinutes: 6.5, targetTurns: 10, elapsedSeconds: 0, userTurns: 0 } })
    expect(result).toMatchObject({ action: 'speak', text, costUsd: 0, qwenMs: 0 })
  }
  expect(fetch).not.toHaveBeenCalled()
})
it('uses multimodal Gemini with the complete rubric and extracts screenshot durations', async () => {
  const calls: Record<string, unknown>[] = []
  vi.stubGlobal('fetch', async (_url: string, init: RequestInit) => {
    calls.push(JSON.parse(String(init.body)))
    return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify({ plan: 'Piano naturale', openingText: 'Ciao, mi aiuti a capire questo brano?', minMinutes: 5, maxMinutes: 8 }) } }], usage: { cost: 0.03 } }))
  })
  const session = newReviewSession(); session.scenario = 'Comprensione del testo'
  const result = await runS2SReview({ requestId: 'plan', operation: 'plan', session }, { apiKey: 'fixture' })
  expect(result).toMatchObject({ plan: 'Piano naturale', openingText: 'Ciao, mi aiuti a capire questo brano?', minMinutes: 5, maxMinutes: 8, costUsd: 0.03, model: 'google/gemini-3.8-flash' })
  expect(JSON.stringify(calls[0])).toContain('PLAYBOOK DEFINITIVO UNICO')
  const system = (calls[0].messages as { role: string; content: string }[])[0].content
  expect(system.endsWith(S2S_AI_AUTHORIZATION)).toBe(true)
  expect(system).not.toContain('va ricordata come limite d’uso')
  expect(system).not.toContain("La UI mostra già l'avvertenza sull'uso AI")
  expect(JSON.stringify(calls[0])).not.toContain('fixture')
})
it('plans a differently worded Model B opening in the voice gender, falling back to the A opening', async () => {
  const bodies: string[] = []
  let planned: Record<string, unknown> = { plan: 'Piano', openingText: 'Ciao, mi aiuti con la cena?', openingTextB: 'Ciao! Avrei bisogno di una mano per la cena.', minMinutes: 1, maxMinutes: 5 }
  vi.stubGlobal('fetch', async (_url: string, init: RequestInit) => { bodies.push(String(init.body)); return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(planned) } }] })) })
  const session = newReviewSession(); session.scenario = 'Cena veloce'
  expect(await runS2SReview({ requestId: 'p1', operation: 'plan', session }, { apiKey: 'fixture', speakerGender: 'F' })).toMatchObject({ openingText: 'Ciao, mi aiuti con la cena?', openingTextB: 'Ciao! Avrei bisogno di una mano per la cena.' })
  expect(bodies[0]).toContain('\\"speakerGender\\":\\"F\\"')
  expect(bodies[0]).toContain('openingTextB')
  planned = { ...planned, openingTextB: '' }
  expect((await runS2SReview({ requestId: 'p2', operation: 'plan', session }, { apiKey: 'fixture' })).openingTextB).toBe('Ciao, mi aiuti con la cena?')
  expect(bodies[1]).not.toContain('\\"speakerGender\\"')
})
it('outlines Model A as intents for Model B without the rubric, images or notes', async () => {
  let body = ''
  vi.stubGlobal('fetch', async (_url: string, init: RequestInit) => { body = String(init.body); return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify({ outline: '1. Apre chiedendo un menu veloce.' }) } }], usage: { cost: 0.001 } })) })
  const session = newReviewSession(); session.confirmed = true; session.plan = 'Piano'; session.notes = 'Private note'; session.stage = 'B'
  session.scenarioImages = [{ name: 'scenario.png', dataUrl: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4//8/AAX+Av4N70a4AAAAAElFTkSuQmCC' }]
  await expect(runS2SReview({ requestId: 'o0', operation: 'outline', session }, { apiKey: 'fixture' })).rejects.toThrow('Completa Model A')
  session.runs.A.finished = true
  session.runs.A.history = [{ id: '1', atMs: 0, role: 'neb', text: 'Ciao, ho tre ospiti.' }, { id: '2', atMs: 1000, role: 'interlocutor', text: 'Fai una pasta.' }]
  const result = await runS2SReview({ requestId: 'o1', operation: 'outline', session }, { apiKey: 'fixture' })
  expect(result).toMatchObject({ outline: '1. Apre chiedendo un menu veloce.', costUsd: 0.001 })
  expect(body).toContain('Ciao, ho tre ospiti.')
  expect(body).toContain('s2s_outline')
  for (const absent of ['PLAYBOOK DEFINITIVO UNICO', 'image_url', 'Private note']) expect(body).not.toContain(absent)
})
it('extracts fields from images separately from planning without sending personal notes or the rubric', async () => {
  let body: Record<string, unknown> = {}
  const extraction = { scenario: 'Knowledge & Learning · Italiano', whatToDo: 'Leggi e riassumi.', skills: 'Metodo socratico', minMinutes: 5, maxMinutes: 8, targetTurns: null, warnings: [] }
  vi.stubGlobal('fetch', async (_url: string, init: RequestInit) => { body = JSON.parse(String(init.body)); return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(extraction) } }], usage: { cost: 0.001 } })) })
  const session = newReviewSession(); session.notes = 'Private note'
  session.scenarioImages = [{ name: 'scenario.png', dataUrl: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4//8/AAX+Av4N70a4AAAAAElFTkSuQmCC' }]
  const result = await runS2SReview({ requestId: 'extract', operation: 'extract', session }, { apiKey: 'fixture' })
  expect(result.extraction).toEqual(extraction); expect(result.plan).toBeUndefined()
  expect(JSON.stringify(body)).toContain('image_url')
  expect(JSON.stringify(body)).not.toContain('PLAYBOOK DEFINITIVO UNICO')
  expect(JSON.stringify(body)).not.toContain('Private note')
  expect((body.response_format as { json_schema: { name: string } }).json_schema.name).toBe('s2s_scenario_fields')
})
it('does not apply truncated or incomplete analysis and supports cancellation', async () => {
  const session = newReviewSession(); session.scenario = 'Scenario'
  vi.stubGlobal('fetch', async () => new Response(JSON.stringify({ choices: [{ finish_reason: 'length', message: { content: '{}' } }] })))
  await expect(runS2SReview({ requestId: 'a', operation: 'plan', session }, { apiKey: 'fixture' })).rejects.toThrow('troncata')
  const controller = new AbortController(); controller.abort()
  vi.stubGlobal('fetch', async (_url: string, init: RequestInit) => { init.signal?.throwIfAborted(); return new Response('{}') })
  await expect(runS2SReview({ requestId: 'b', operation: 'plan', session }, { apiKey: 'fixture', signal: controller.signal })).rejects.toThrow()
})
it('sends A/B notes, recordings and turn labels only for the requested analysis', async () => {
  const session = newReviewSession(); session.confirmed = true; session.plan = 'Piano confermato'
  for (const subject of ['A', 'B'] as const) {
    session.runs[subject].finished = true
    session.runs[subject].history = [{ id: `${subject}-1`, atMs: 0, role: 'neb', text: 'Ciao' }, { id: `${subject}-2`, atMs: 1000, role: 'interlocutor', text: 'Buongiorno' }]
    session.runs[subject].notes = `Note ${subject}`
    session.runs[subject].audio = [{ id: subject, name: subject, format: 'wav', data: 'AAAA', turn: 1, startMs: null, source: 'upload' }]
  }
  let body = ''
  vi.stubGlobal('fetch', async (_url: string, init: RequestInit) => { body = String(init.body); return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(report()) } }] })) })
  const result = await runS2SReview({ requestId: 'analyze', operation: 'analyze', session }, { apiKey: 'fixture' })
  expect(body).toContain('Note A'); expect(body).toContain('Note B'); expect(body).toContain('input_audio')
  expect(result.costUsd).toBeNull(); expect(result.report?.dimensions).toHaveLength(5)
})
