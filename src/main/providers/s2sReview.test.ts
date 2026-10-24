import { afterEach, expect, it, vi } from 'vitest'
import { guardReviewEvidence, replyTimings, reviewConsistencyIssues, runS2SReview, S2S_AI_AUTHORIZATION } from './s2sReview'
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

function finishedSession() {
  const session = newReviewSession(); session.confirmed = true; session.plan = 'Piano confermato'
  for (const subject of ['A', 'B'] as const) {
    session.runs[subject].finished = true
    session.runs[subject].history = [{ id: `${subject}-1`, atMs: 0, role: 'neb', text: 'Ciao' }, { id: `${subject}-2`, atMs: 1000, role: 'interlocutor', text: 'Buongiorno' }]
    session.runs[subject].audio = [{ id: subject, name: subject, format: 'wav', data: 'AAAA', turn: null, startMs: 0, source: 'live' }]
  }
  return session
}
const keyed = { scenarioType: 'IQ', decisiveDimension: 'Utility', summary: 'Sintesi', comparability: 'Comparabile', limitations: [],
  dimensions: { overall: { choice: 'Model A', reason: 'Più completo', evidence: ['Turn 2'] }, naturalness: { choice: 'Model B', reason: 'Più caldo', evidence: ['Turn 2'] }, utility: { choice: 'Model A', reason: 'Dati completi', evidence: ['Turn 2'] }, audioQuality: { choice: 'Both good', reason: 'Pulito', evidence: [] }, conversationalDynamics: { choice: 'Tie', reason: 'Turni corretti', evidence: [] } },
  taskSuccess: { A: 'Pass', B: 'Partial', reasonA: 'Completo', reasonB: 'Manca il prezzo' }, clusters: [{ model: 'B', label: 'Wrong Accent / Variant', severity: 'Minor', evidence: ['Turn 2: "attenti"'], reason: 'Doppia', needsVerification: false }],
  rationale: 'Overall Preference — Model A preferred: Utility decides.\n\nNaturalness / Engagement / Aesthetics – Model B preferred: warmer.\n\nUtility - Model A preferred: complete.\n\nAudio Quality — Both good: clean.\n\nTask Success — Model B, Partial: no price.' }

it('gives the A/B analysis the full output budget, playbook options and real turn numbers, retrying a cut-off answer', async () => {
  const bodies: Record<string, unknown>[] = []
  vi.stubGlobal('fetch', async (_url: string, init: RequestInit) => {
    bodies.push(JSON.parse(String(init.body)))
    return bodies.length === 1
      ? new Response(JSON.stringify({ choices: [{ finish_reason: 'length', message: { content: '{"scenarioType":"IQ"' } }], usage: { cost: 0.05, completion_tokens: 64000, completion_tokens_details: { reasoning_tokens: 61000 } } }))
      : new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(keyed) } }], usage: { cost: 0.04 } }))
  })
  const result = await runS2SReview({ requestId: 'analyze', operation: 'analyze', session: finishedSession() }, { apiKey: 'fixture' })
  expect(bodies.map(b => [b.max_tokens, (b.reasoning as { effort: string }).effort])).toEqual([[64000, 'high'], [64000, 'medium']])
  const schema = (bodies[0].response_format as { json_schema: { schema: { properties: Record<string, { properties: Record<string, { properties: { choice: { enum: string[] } } }> }> } } }).json_schema.schema
  expect(schema.properties.dimensions.properties.naturalness.properties.choice.enum).toEqual(['Model A', 'Model B'])
  expect(schema.properties.dimensions.properties.conversationalDynamics.properties.choice.enum).toEqual(['Model A', 'Model B', 'Tie', 'Skip'])
  expect(JSON.stringify(bodies[0])).toContain('\\"turn\\":2')
  expect(JSON.stringify(bodies[0])).toContain('ANALISI A/B SECONDO IL PLAYBOOK v14')
  expect(result.costUsd).toBeCloseTo(0.09)
  expect(result.report).toMatchObject({ scenarioType: 'IQ', decisiveDimension: 'Utility' })
  expect(result.report?.dimensions.map(d => [d.name, d.choice])).toEqual([['Overall', 'Model A'], ['Naturalness / Engagement / Aesthetics', 'Model B'], ['Utility', 'Model A'], ['Audio Quality', 'Preliminare: Both good'], ['Conversational Dynamics', 'Preliminare: Tie']])
  const limitations = result.report!.limitations.join('\n')
  expect(limitations).toContain('«Conversational Dynamics — Tie:»')
  expect(limitations).toContain('«Flagged Error Cluster — Model B, Wrong Accent / Variant:»')
  expect(limitations).toContain('severity Minor non documentata')
  expect(limitations).not.toContain('Utility — Model A preferred')
  expect(result.report?.clusters[0].needsVerification).toBe(true)
})
it('uses the official onboarding cluster names and checks how the model addressed the user voice', async () => {
  let body = ''
  vi.stubGlobal('fetch', async (_url: string, init: RequestInit) => { body = String(init.body); return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(keyed) } }] })) })
  await runS2SReview({ requestId: 'analyze', operation: 'analyze', session: finishedSession() }, { apiKey: 'fixture', speakerGender: 'F' })
  const payload = JSON.parse(body) as { messages: { content: unknown }[]; response_format: { json_schema: { schema: { properties: { clusters: { items: { properties: { label: { enum: string[] } } } } } } } } }
  const labels = payload.response_format.json_schema.schema.properties.clusters.items.properties.label.enum
  expect(labels).toEqual(expect.arrayContaining(['Instruction Following Quality', 'Anthropomorphism', 'Not Locally Relevant', 'Wrong Gender', 'Looping / LLMism', 'Bad ASR / Misunderstanding']))
  expect(labels).not.toContain('Model Refusals')
  expect(payload.messages[0].content).toContain('ONBOARDING UFFICIALE AETHER S2S')
  expect(JSON.stringify(payload.messages[1].content)).toContain('\\"speakerGender\\":\\"F\\"')
})
it('reports how a twice cut-off analysis spent its tokens', async () => {
  vi.stubGlobal('fetch', async () => new Response(JSON.stringify({ choices: [{ finish_reason: 'length', message: { content: '' } }], usage: { completion_tokens: 64000, completion_tokens_details: { reasoning_tokens: 63000 } } })))
  await expect(runS2SReview({ requestId: 'a', operation: 'analyze', session: finishedSession() }, { apiKey: 'fixture' })).rejects.toThrow('64000 token generati, 63000 di ragionamento')
})
it('finds no consistency issue when the rationale matches every vote', () => {
  const matching = { ...report(), dimensions: report().dimensions.map(d => ({ ...d, choice: d.name === 'Overall' || d.name.startsWith('Naturalness') ? 'Model A' : d.name === 'Conversational Dynamics' ? 'Tie' : 'Both good' })), clusters: [], taskSuccess: { A: 'Pass', B: 'Fail', reasonA: '', reasonB: '' },
    rationale: 'Overall Preference — Model A preferred: x. Naturalness / Engagement / Aesthetics — Model A preferred: x. Utility — Both good: x. Audio Quality — Both good: x. Conversational Dynamics — Tie: x. Task Success — Model B, Fail: x.' }
  expect(reviewConsistencyIssues(matching)).toEqual([])
})

it('measures from the capture when the model answered NEB and how much it spoke over NEB', () => {
  // 2 s of silence, then 1 s of model speech, at 16 kHz mono.
  const pcm = Buffer.alloc(30 * 3200)
  for (let i = 20 * 3200; i < pcm.length; i += 2) pcm.writeInt16LE(3000, i)
  const data = Buffer.concat([Buffer.alloc(44), pcm]).toString('base64')
  const timings = replyTimings({ audio: [{ id: 'a', name: 'Cattura', format: 'wav', data, source: 'live', turn: null, startMs: 0 }], history: [
    { id: '1', role: 'neb', text: 'Ciao', atMs: 0, endMs: 1500 }, { id: '2', role: 'interlocutor', text: 'Risposta', atMs: 3000 },
    { id: '3', role: 'neb', text: 'Aspetta', atMs: 2500, endMs: 2800 }, { id: '4', role: 'neb', text: 'Senza orario', atMs: 3500 }] })
  expect(timings).toEqual([{ turn: 1, modelStartsAfterS: 0.5, modelSpeechDuringNebS: 0 }, { turn: 3, modelStartsAfterS: 0, modelSpeechDuringNebS: 0.3 }])
})
