import type { LiveHistoryItem } from './live'
import { parseLiveImageData, type LiveImageData } from './liveMaterials'

export const S2S_REVIEW_MODEL = 'google/gemini-3.8-flash'
export type Subject = 'A' | 'B'
export type ReviewStage = 'scenario' | 'plan' | 'A' | 'B' | 'evidence' | 'result'
export const SCENARIO_FIELDS = ['scenario', 'whatToDo', 'skills', 'minMinutes', 'maxMinutes', 'targetTurns'] as const
export type ScenarioField = typeof SCENARIO_FIELDS[number]
export interface ScenarioExtraction { scenario: string; whatToDo: string; skills: string; minMinutes: number | null; maxMinutes: number | null; targetTurns: number | null; warnings: string[] }
/** For Model B: what NEB did with Model A, so both runs test the same things in a similar arc. */
export interface GuidedContext { plan: string; subject: Subject; targetMinutes: number; targetTurns: number; openingText?: string; reference?: string; maxMinutes?: number }
export interface GuidedTurnContext extends GuidedContext { elapsedSeconds: number; userTurns: number }
export interface ReviewAudio { id: string; name: string; format: 'wav' | 'mp3' | 'm4a' | 'ogg' | 'flac'; data: string; source: 'live' | 'upload'; turn: number | null; startMs: number | null }
export interface ReviewUtterance extends LiveHistoryItem { id: string; atMs: number; endMs?: number }
/** outline: Model A's trajectory as intents, written once A ends, so B covers the same ground in its own words. */
export interface ReviewRun { history: ReviewUtterance[]; audio: ReviewAudio[]; notes: string; screenshots: LiveImageData[]; durationMs: number; captureWarning: string; finished: boolean; outline?: string }
export interface ReviewDimension { name: string; choice: string; reason: string; evidence: string[] }
export interface ReviewCluster { model: Subject; label: string; severity: string; evidence: string[]; reason: string; needsVerification: boolean }
export interface ReviewReport { scenarioType?: string; decisiveDimension?: string; summary: string; dimensions: ReviewDimension[]; taskSuccess: { A: string; B: string; reasonA: string; reasonB: string }; clusters: ReviewCluster[]; rationale: string; limitations: string[]; comparability: string }
export interface ReviewSession {
  schemaVersion: 1; id: string; updatedAt: string; stage: ReviewStage; scenario: string; whatToDo: string; skills: string;
  minMinutes: number; maxMinutes: number; durationSource?: 'scenario' | 'manual'; targetTurns: number; uiOptions: string; scenarioImages: LiveImageData[];
  plan: string; openingText?: string; openingTextB?: string; confirmed: boolean; notes: string; runs: Record<Subject, ReviewRun>; report: ReviewReport | null;
  model: string; costUsd: number | null
  scenarioOverrides?: ScenarioField[]; scenarioExtractionWarnings?: string[]
}
export interface ReviewRequest { requestId: string; operation: 'extract' | 'plan' | 'outline' | 'analyze'; session: ReviewSession }
export interface ReviewResponse { model: string; costUsd: number | null; extraction?: ScenarioExtraction; plan?: string; openingText?: string; openingTextB?: string; outline?: string; minMinutes?: number; maxMinutes?: number; report?: ReviewReport }
export interface S2SReviewApi {
  getS2SReview(): Promise<ReviewSession | null>
  saveS2SReview(session: ReviewSession): Promise<void>
  runS2SReview(request: ReviewRequest): Promise<ReviewResponse>
  cancelS2SReview(requestId: string): Promise<void>
}
export function emptyReviewRun(): ReviewRun { return { history: [], audio: [], notes: '', screenshots: [], durationMs: 0, captureWarning: '', finished: false } }
export function newReviewSession(): ReviewSession { return { schemaVersion: 1, id: crypto.randomUUID(), updatedAt: new Date().toISOString(), stage: 'scenario', scenario: '', whatToDo: '', skills: '', minMinutes: 5, maxMinutes: 15, durationSource: 'scenario', targetTurns: 10, uiOptions: '', scenarioImages: [], scenarioOverrides: [], scenarioExtractionWarnings: [], plan: '', openingText: '', openingTextB: '', confirmed: false, notes: '', runs: { A: emptyReviewRun(), B: emptyReviewRun() }, report: null, model: S2S_REVIEW_MODEL, costUsd: 0 } }
export function targetMinutes(session: Pick<ReviewSession, 'minMinutes' | 'maxMinutes'>): number { return (session.minMinutes + session.maxMinutes) / 2 }
/** User turns to aim for when the task states none: about 1.2 per minute, from real guided runs. */
export function estimatedTurns(session: Pick<ReviewSession, 'minMinutes' | 'maxMinutes'>): number { return Math.max(3, Math.min(100, Math.round(targetMinutes(session) * 1.2))) }
/** Why the editable duration/turn fields cannot be saved yet, or '' when they can. */
export function scenarioNumbersProblem(session: Pick<ReviewSession, 'minMinutes' | 'maxMinutes' | 'targetTurns'>): string {
  const { minMinutes: min, maxMinutes: max, targetTurns: turns } = session
  if (!Number.isFinite(min) || min < 1 || min > 60) return 'I minuti minimi devono essere tra 1 e 60.'
  if (!Number.isFinite(max) || max < min || max > 60) return 'I minuti massimi devono essere tra il minimo e 60.'
  if (!Number.isInteger(turns) || turns < 1 || turns > 100) return 'I turni utente devono essere un numero intero tra 1 e 100.'
  return ''
}
export function turnRange(aTurns: number, fallback: number): [number, number] { return aTurns ? [Math.max(1, aTurns - 3), aTurns + 3] : [Math.max(1, fallback - 2), fallback + 2] }
function obj(v: unknown): Record<string, unknown> { if (!v || typeof v !== 'object' || Array.isArray(v)) throw new Error('Dati S2S non validi.'); return v as Record<string, unknown> }
function txt(v: unknown, max = 20000): string { if (typeof v !== 'string' || v.length > max) throw new Error('Testo S2S mancante o troppo lungo.'); return v }
function num(v: unknown, min: number, max: number): number { if (typeof v !== 'number' || !Number.isFinite(v) || v < min || v > max) throw new Error('Numero S2S fuori intervallo.'); return v }
function bool(v: unknown): boolean { if (typeof v !== 'boolean') throw new Error('Stato S2S non valido.'); return v }
function list<T>(v: unknown, max: number, parse: (v: unknown) => T): T[] { if (!Array.isArray(v) || v.length > max) throw new Error('Troppi elementi S2S.'); return v.map(parse) }
export function parseScenarioExtraction(value: unknown): ScenarioExtraction {
  const v = obj(value)
  const minMinutes = v.minMinutes === null ? null : num(v.minMinutes, 1, 60)
  const maxMinutes = v.maxMinutes === null ? null : num(v.maxMinutes, 1, 60)
  const targetTurns = v.targetTurns === null ? null : num(v.targetTurns, 1, 100)
  if (minMinutes !== null && maxMinutes !== null && minMinutes > maxMinutes || targetTurns !== null && !Number.isInteger(targetTurns)) throw new Error('Durata o turni estratti non validi.')
  return { scenario: txt(v.scenario).trim(), whatToDo: txt(v.whatToDo).trim(), skills: txt(v.skills, 8000).trim(), minMinutes, maxMinutes, targetTurns, warnings: list(v.warnings, 20, x => txt(x, 3000)) }
}
export function scenarioOverrides(session: ReviewSession): ScenarioField[] {
  // Existing saved sessions predate explicit edit tracking; retain their typed values.
  return session.scenarioOverrides ?? SCENARIO_FIELDS.filter(key => key === 'minMinutes' || key === 'maxMinutes' ? session.durationSource === 'manual' : key === 'targetTurns' ? session.targetTurns !== 10 : Boolean(session[key].trim()))
}
export function applyScenarioExtraction(session: ReviewSession, extraction: ScenarioExtraction): ReviewSession {
  const overrides = scenarioOverrides(session), next = { ...session }, warnings = [...extraction.warnings]
  const missing: string[] = [], preserved: string[] = []
  const labels: Record<ScenarioField, string> = { scenario: 'scenario', whatToDo: 'What to do', skills: 'Skills tested', minMinutes: 'minuti minimi', maxMinutes: 'minuti massimi', targetTurns: 'turni utente' }
  for (const key of ['scenario', 'whatToDo', 'skills'] as const) {
    if (overrides.includes(key)) { preserved.push(labels[key]); continue }
    if (extraction[key]) next[key] = extraction[key]
    else missing.push(labels[key])
  }
  const duration = { minMinutes: session.minMinutes, maxMinutes: session.maxMinutes }
  for (const key of ['minMinutes', 'maxMinutes'] as const) {
    if (overrides.includes(key) || session.durationSource === 'manual') preserved.push(labels[key])
    else if (extraction[key] !== null) duration[key] = extraction[key]
    else missing.push(labels[key])
  }
  if (duration.minMinutes <= duration.maxMinutes) Object.assign(next, duration)
  else warnings.push('Durata incompleta: inserisci manualmente minimo e massimo. I valori precedenti sono stati mantenuti.')
  if (overrides.includes('targetTurns')) preserved.push(labels.targetTurns)
  else if (extraction.targetTurns !== null) next.targetTurns = extraction.targetTurns
  else {
    next.targetTurns = estimatedTurns(next)
    warnings.push(`Turni utente non indicati: stimati ${next.targetTurns} dalla durata (circa 1,2 al minuto). Sono un riferimento, non un minimo ufficiale.`)
  }
  if (missing.length) warnings.push(`Non leggibili o non indicati: ${missing.join(', ')}. I valori precedenti restano invariati.`)
  if (preserved.length) warnings.push(`Modifiche manuali mantenute: ${preserved.join(', ')}.`)
  return { ...next, scenarioOverrides: overrides, scenarioExtractionWarnings: warnings, confirmed: false, plan: '', openingText: '', openingTextB: '', report: null }
}
export function parseGuidedContext(value: unknown): GuidedContext {
  const v = obj(value); if (v.subject !== 'A' && v.subject !== 'B') throw new Error('Modello S2S non valido.')
  const targetTurns = num(v.targetTurns, 1, 100); if (!Number.isInteger(targetTurns)) throw new Error('Turni S2S non validi.')
  return { plan: txt(v.plan, 7000), subject: v.subject, targetMinutes: num(v.targetMinutes, 1, 60), targetTurns, ...(v.openingText === undefined ? {} : { openingText: txt(v.openingText, 4000) }), ...(v.reference === undefined ? {} : { reference: txt(v.reference, 8000) }), ...(v.maxMinutes === undefined ? {} : { maxMinutes: num(v.maxMinutes, 1, 60) }) }
}

/**
 * Compact outline of NEB's own turns with Model A, in order, for steering Model B.
 * Only NEB's lines: B must not inherit what Model A invented.
 */
export function guidedReference(history: readonly { role: string; text: string }[], maxChars = 7500): string {
  const lines: string[] = []
  let turn = 0
  for (const item of history) {
    if (item.role !== 'neb') continue
    turn++
    const text = item.text.replace(/<[^<>\n]{1,40}>/g, '').replace(/\s+/g, ' ').trim()
    lines.push(`${turn}. ${text.length > 260 ? `${text.slice(0, 257)}…` : text}`)
  }
  const modelTurns = history.filter(item => item.role === 'interlocutor').length
  let outline = `Con Model A: ${turn} battute NEB, ${modelTurns} risposte del modello.\n${lines.join('\n')}`
  while (outline.length > maxChars && lines.length > 1) { lines.splice(Math.floor(lines.length / 2), 1); outline = `Con Model A: ${turn} battute NEB, ${modelTurns} risposte del modello (alcune omesse).\n${lines.join('\n')}` }
  return outline.slice(0, maxChars)
}
/** What Model B is steered with: A's outline of intents when available, otherwise NEB's own lines with A. */
export function trajectoryReference(history: readonly { role: string; text: string }[], outline?: string): string {
  if (!outline?.trim()) return guidedReference(history)
  const nebTurns = history.filter(item => item.role === 'neb').length, modelTurns = history.filter(item => item.role === 'interlocutor').length
  return `Traccia con Model A: ${nebTurns} battute NEB, ${modelTurns} risposte del modello. Intenti, non frasi da ripetere.
${outline.trim()}`.slice(0, 8000)
}
export function parseGuidedTurn(value: unknown): GuidedTurnContext { const v = obj(value); return { ...parseGuidedContext(v), elapsedSeconds: num(v.elapsedSeconds, 0, 86400), userTurns: num(v.userTurns, 0, 500) } }
export function parseReviewAudio(value: unknown): ReviewAudio {
  const v = obj(value)
  if (!['wav', 'mp3', 'm4a', 'ogg', 'flac'].includes(String(v.format)) || !['live', 'upload'].includes(String(v.source))) throw new Error('Formato audio S2S non supportato.')
  const data = txt(v.data, 28 * 1024 * 1024)
  if (!data || !/^[A-Za-z0-9+/]+={0,2}$/.test(data) || data.length % 4) throw new Error('Audio S2S non valido (massimo 20 MB per file).')
  const turn = v.turn === null ? null : num(v.turn, 1, 100)
  if (turn !== null && !Number.isInteger(turn)) throw new Error('Turno audio non valido.')
  return { id: txt(v.id, 100), name: txt(v.name, 160), format: v.format as ReviewAudio['format'], source: v.source as ReviewAudio['source'], data, turn, startMs: v.startMs === null ? null : num(v.startMs, 0, 86400000) }
}
export function parseReviewReport(value: unknown): ReviewReport {
  const v = obj(value), ts = obj(v.taskSuccess)
  if (![ts.A, ts.B].every(x => ['Pass', 'Partial', 'Fail', 'Non verificabile'].includes(String(x)))) throw new Error('Task Success non valido.')
  const evidence = (v: unknown) => list(v, 30, x => txt(x, 3000))
  const dimensions = list(v.dimensions, 12, item => { const d = obj(item); return { name: txt(d.name, 120), choice: txt(d.choice, 200), reason: txt(d.reason, 8000), evidence: evidence(d.evidence) } })
  const expected = ['Overall', 'Audio Quality', 'Conversational Dynamics', 'Naturalness / Engagement / Aesthetics', 'Utility']
  if (dimensions.length !== expected.length || expected.some(name => dimensions.filter(d => d.name === name).length !== 1)) throw new Error('Analisi incompleta: devono essere presenti tutte le cinque dimensioni.')
  return { ...(v.scenarioType === undefined ? {} : { scenarioType: txt(v.scenarioType, 40) }), ...(v.decisiveDimension === undefined ? {} : { decisiveDimension: txt(v.decisiveDimension, 120) }), summary: txt(v.summary, 8000), dimensions, taskSuccess: { A: String(ts.A), B: String(ts.B), reasonA: txt(ts.reasonA, 8000), reasonB: txt(ts.reasonB, 8000) },
    clusters: list(v.clusters, 40, item => { const c = obj(item); if (c.model !== 'A' && c.model !== 'B') throw new Error('Cluster senza modello.'); return { model: c.model, label: txt(c.label, 200), severity: txt(c.severity, 200), evidence: evidence(c.evidence), reason: txt(c.reason, 5000), needsVerification: bool(c.needsVerification) } }),
    rationale: txt(v.rationale, 30000), limitations: list(v.limitations, 30, x => txt(x, 3000)), comparability: txt(v.comparability, 8000) }
}
export function parseReviewSession(value: unknown): ReviewSession {
  const v = obj(value), runs = obj(v.runs)
  if (v.schemaVersion !== 1 || !['scenario', 'plan', 'A', 'B', 'evidence', 'result'].includes(String(v.stage))) throw new Error('Sessione S2S non valida.')
  const minMinutes = num(v.minMinutes, 1, 60), maxMinutes = num(v.maxMinutes, minMinutes, 60)
  const parseRun = (value: unknown): ReviewRun => { const r = obj(value); return {
    history: list(r.history, 400, item => { const h = obj(item); if (h.role !== 'neb' && h.role !== 'interlocutor') throw new Error('Ruolo S2S non valido.'); return { id: txt(h.id, 100), role: h.role, text: txt(h.text, 16000), atMs: num(h.atMs, 0, 86400000), ...(h.partial === undefined ? {} : { partial: bool(h.partial) }), ...(h.manual === undefined ? {} : { manual: bool(h.manual) }), ...(h.endMs === undefined ? {} : { endMs: num(h.endMs, 0, 86400000) }) } }),
    audio: list(r.audio, 100, parseReviewAudio), notes: txt(r.notes, 40000), screenshots: list(r.screenshots, 6, parseLiveImageData), durationMs: num(r.durationMs, 0, 86400000), captureWarning: txt(r.captureWarning, 3000), finished: bool(r.finished), ...(r.outline === undefined ? {} : { outline: txt(r.outline, 4000) }) } }
  const parsedRuns = { A: parseRun(runs.A), B: parseRun(runs.B) }
  const totalAudio = [...parsedRuns.A.audio, ...parsedRuns.B.audio].reduce((n, a) => n + a.data.length, 0)
  if (totalAudio > 120 * 1024 * 1024) throw new Error('Audio complessivo oltre 90 MB. Rimuovi alcuni file prima di continuare.')
  const targetTurns = num(v.targetTurns, 1, 100); if (!Number.isInteger(targetTurns)) throw new Error('Numero turni S2S non valido.')
  const scenarioOverrides = v.scenarioOverrides === undefined ? undefined : list(v.scenarioOverrides, SCENARIO_FIELDS.length, key => { if (!SCENARIO_FIELDS.includes(key as ScenarioField)) throw new Error('Campo scenario non valido.'); return key as ScenarioField })
  return { schemaVersion: 1, id: txt(v.id, 100), updatedAt: txt(v.updatedAt, 100), stage: v.stage as ReviewStage, scenario: txt(v.scenario), whatToDo: txt(v.whatToDo), skills: txt(v.skills, 8000), minMinutes, maxMinutes, durationSource: v.durationSource === 'manual' ? 'manual' : 'scenario', targetTurns, uiOptions: txt(v.uiOptions, 12000), scenarioImages: list(v.scenarioImages, 4, parseLiveImageData), plan: txt(v.plan, 7000), openingText: v.openingText === undefined ? '' : txt(v.openingText, 4000), ...(v.openingTextB === undefined ? {} : { openingTextB: txt(v.openingTextB, 4000) }), confirmed: bool(v.confirmed), notes: txt(v.notes, 40000), runs: parsedRuns, report: v.report === null ? null : parseReviewReport(v.report), model: txt(v.model, 200), costUsd: v.costUsd === null ? null : num(v.costUsd, 0, 10000), ...(scenarioOverrides === undefined ? {} : { scenarioOverrides }), scenarioExtractionWarnings: list(v.scenarioExtractionWarnings ?? [], 30, x => txt(x, 3000)) }
}
export function parseReviewRequest(value: unknown): ReviewRequest {
  const v = obj(value), session = parseReviewSession(v.session)
  if (v.operation !== 'extract' && v.operation !== 'plan' && v.operation !== 'outline' && v.operation !== 'analyze') throw new Error('Operazione S2S non valida.')
  const requestId = txt(v.requestId, 100); if (!requestId) throw new Error('Richiesta S2S senza ID.')
  if (v.operation === 'extract' && (!session.scenarioImages.length || session.confirmed || session.stage !== 'scenario')) throw new Error('Aggiungi uno screenshot nella fase Scenario prima di compilare i campi.')
  if (v.operation === 'plan' && !session.scenario.trim() && !session.scenarioImages.length) throw new Error('Inserisci lo scenario o uno screenshot.')
  if (v.operation === 'outline' && (!session.confirmed || !session.runs.A.finished || !session.runs.A.history.some(h => h.role === 'neb'))) throw new Error('Completa Model A prima di preparare la traccia per Model B.')
  if (v.operation === 'analyze' && (!session.confirmed || !session.plan.trim() || (['A', 'B'] as const).some(model => !session.runs[model].finished || !session.runs[model].history.some(h => h.role === 'neb') || !session.runs[model].history.some(h => h.role === 'interlocutor')))) throw new Error('Conferma il piano e completa entrambe le conversazioni prima dell’analisi.')
  return { requestId, operation: v.operation, session }
}
