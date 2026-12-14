import { parseLiveMaterials, type LiveMaterial, type LiveCaptureSource, type LiveImageData } from './liveMaterials'
import { parseGuidedContext, parseGuidedTurn, type GuidedContext, type GuidedTurnContext } from './s2sReview'

export const MAX_LIVE_AUDIO_BYTES = 16000 * 2 * 180
/** Gemini renders <sigh>, <laugh>, <short pause>… as sounds; nothing else should read or show them. */
const VOCAL_TAG = /\s*<[a-z][a-z -]{0,30}>/gi
export function stripVocalTags(text: string): string {
  return text.replace(VOCAL_TAG, '').replace(/^\s+/, '')
}
/** Longer questions need more transcription time; both processes share the deadline. */
export function liveReasoningTimeoutMs(audioBytes = 0): number {
  return Math.min(90_000, 35_000 + Math.ceil(audioBytes / 32000) * 500)
}

export interface LiveProfile {
  id: string
  name: string
  context: string
  language: 'auto' | 'it' | 'en' | 'ar'
  tone: 'professional' | 'conversational'
}
export type RewriteLanguage = Exclude<LiveProfile['language'], 'auto'>

export const ZARA_INTERVIEW_PROFILE: Readonly<LiveProfile> = {
  id: 'zara-interview',
  name: 'Zara · Full-Stack e AI Coding',
  context: 'Colloquio tecnico Full-Stack Developer / AI Coding Expert. Ambiti: sviluppo web, API e sistemi distribuiti, SQL, debugging in produzione, revisione di codice e valutazione di output AI. Collega ogni domanda ai fatti pertinenti del background e agli eventuali materiali del turno.',
  language: 'auto',
  tone: 'professional'
}
export interface LiveLimits { durationMinutes: number; maxTurns: number; maxCostUsd: number }
export const DEFAULT_LIVE_LIMITS: LiveLimits = { durationMinutes: 20, maxTurns: 40, maxCostUsd: 1 }
/** The voice NEB speaks with this session: grammatical gender and whether it renders <sigh>-style tags. */
export interface LiveSpeaker { gender?: 'M' | 'F'; vocalTags: boolean }
export interface LiveConfig { schemaVersion: 1; background: string; persona: string; profiles: LiveProfile[]; selectedProfileId: string; limits?: LiveLimits; s2s?: GuidedContext; speaker?: LiveSpeaker }
/** manual: a NEB line the user typed during the live, spoken word for word. */
export interface LiveHistoryItem { role: 'neb' | 'interlocutor'; text: string; partial?: boolean; manual?: boolean }
export interface LiveTurnRequest {
  requestId: string
  profile: LiveProfile
  background: string
  persona: string
  history: LiveHistoryItem[]
  audioPcm?: Uint8Array
  transcript?: string
  opening?: boolean
  endOfTurn?: boolean
  materials?: LiveMaterial[]
  visualOnly?: boolean
  s2s?: GuidedTurnContext
  speaker?: LiveSpeaker
  /** The words the user typed for NEB: only the model audio heard before them is transcribed. */
  manualText?: string
  /** Private instruction for a single spoken line, never part of the transcript. */
  rewriteText?: string
  /** Rispondi ora while the other side was mid-sentence: the audio stops where they were cut off. */
  interrupting?: boolean
  /** Only transcribe audioPcm (a piece of a long reply, or the last one): no NEB reply. */
  transcribeOnly?: boolean
  /** The part of the same reply already transcribed in pieces, before audioPcm. */
  heardBefore?: string
}
export interface LiveQwenStep { kind: 'decision' | 'transcription' | 'repair'; durationMs: number; costLookupMs: number; completionTokens?: number }
export interface LiveDecision { action: 'speak' | 'wait' | 'pause' | 'complete'; transcript: string; text: string; reason: string; costUsd: number | null; qwenMs: number; knownCostUsd?: number; repairAttempted?: boolean; retryable?: boolean; validationIssue?: string; qwenSteps?: LiveQwenStep[]; speechLanguage?: RewriteLanguage }
/** Early output of a streamed turn: the recognized question, then validated sentences to speak. */
export type LiveTextEvent = { transcript: string } | { segment: string; speechLanguage?: RewriteLanguage }
export interface LiveApi {
  getLiveConfig(): Promise<LiveConfig>
  saveLiveConfig(config: LiveConfig): Promise<LiveConfig>
  generateLiveTurn(request: LiveTurnRequest, onText?: (event: LiveTextEvent) => void): Promise<LiveDecision>
  cancelLiveTurn(requestId?: string): Promise<void>
  /** Transcription that runs beside the live turn, so neither cancels the other. */
  transcribeLiveAudio(request: LiveTurnRequest): Promise<LiveDecision>
  getLiveCaptureSources(): Promise<LiveCaptureSource[]>
  captureLiveSource(sourceId: string): Promise<LiveImageData>
  readLiveClipboardImage(): Promise<LiveImageData>
  importLiveImage(data: Uint8Array, name: string): Promise<LiveImageData>
}

/** Curated professional facts from the supplied background, as of 4 October 2026. */
export const DEFAULT_LIVE_CONFIG: LiveConfig = {
  schemaVersion: 1,
  limits: { ...DEFAULT_LIVE_LIMITS },
  background: `Sono Radhouane Nebili, preferisco Neb. Sono un Full-Stack Developer nell'area di Modena con 7+ anni di esperienza dichiarati nel CV di settembre 2026.
Nel CV lavoro come Web Developer in TEL&CO Srl da agosto 2019; nella stessa azienda ho svolto uno stage da giugno a settembre 2018. Mi occupo di sviluppo e manutenzione web full-stack, integrazioni API, funzionalità AI, integrazione LLM e workflow agentici, test, debugging, deployment e supporto in produzione. Collaboro con team e stakeholder per chiarire requisiti e consegnare soluzioni manutenibili.
Competenze dichiarate nel CV: PHP, JavaScript, TypeScript, Node.js, Next.js, REST API, Microsoft Power Platform, Docker, integrazione di sistemi, automazione e prompt engineering. Non sono documentati livelli di seniority per ciascuna tecnologia, metriche di impatto, clienti, dimensioni del team o singoli progetti aziendali.
Formazione: Technical Institute Diploma, Electronics & Computer Science, ITIS Fermo Corni (2016); Higher Technical Diploma in Software Systems Programming for Industry 4.0, IFOA (2019). Non ho una laurea documentata. Il CV riporta Microsoft Power Platform Developer Associate PL-400; data e validità corrente vanno verificate.
Italiano e arabo sono lingue native/bilingui; inglese Professional Working Proficiency. Non è documentato un livello CEFR o una certificazione linguistica.
Uso o esploro strumenti di coding AI quali Claude Code, Codex, GitHub Copilot, Hermes Agent, OpenClaw, ORCA ADE e Antigravity. Il contesto aggiuntivo comprende SQL, Power BI, Windows/WSL, DDEV, WordPress/Joomla, Azure AI Foundry, Supabase, Stripe e Vercel: non attribuire automaticamente esperienza avanzata o uso professionale in produzione a ciascuno.
Ho riferito attività di valutazione di interazioni vocali AI su Outlier nel settembre 2026, distinte dall'impiego aziendale; periodo contrattuale e titolo ufficiale non sono confermati. Non presentarle come ricerca accademica. Ho interesse per automazione, sistemi vocali e applicazioni AI; i progetti personali discussi sono esplorazioni, senza risultati, clienti o deployment verificati.
Il mio focus è applicare AI e integrazioni software a problemi concreti. Non sono documentati addestramento di modelli da zero, ruoli di leadership o gestione di persone. Se mancano dettagli personali o un episodio concreto, chiedere chiarimenti anziché inventare.`,
  persona: `Parla come Neb: diretto, pragmatico, curioso, competente e naturalmente critico. Risposte chiare, concrete e conversazionali, con frasi di lunghezza variabile. Spiega prima il concetto semplice, poi i dettagli utili. Adatta lingua e formalità al profilo e all'interlocutore; in auto usa la lingua della conversazione, con italiano come base se non è chiara.
Nel lavoro resta educato, sintetico e umano; evita formule burocratiche, enfasi artificiale e frasi da assistente AI. Usa transizioni come "secondo me", "più che altro", "nel senso" o "ci sta" solo quando naturali, senza caricature né intercalari ripetuti. Pause brevi e riformulazioni devono seguire il pensiero, senza teatralità. Non inserire istruzioni vocali o indicazioni di scena nel testo da pronunciare.
Riconosci l'incertezza, chiedi chiarimenti quando necessario e metti in discussione ciò che non torna. Non fingere certezza. Preferisci soluzioni semplici, utilizzabili e automatizzabili. Usa ironia leggera solo se adatta al contesto. Una risposta semplice è breve; una questione tecnica può richiedere qualche dettaglio concreto.`,
  profiles: [
    { id: 'full-stack', name: 'Colloquio full-stack', context: 'Colloquio tecnico e conoscitivo. Collega esperienza documentata a requisiti e domande. Non inventare episodi STAR, risultati o stack di singoli progetti.', language: 'auto', tone: 'professional' },
    { id: 'ai-automation', name: 'AI e automazione', context: 'Conversazione su integrazioni LLM, applicazioni AI e automazione. Distingui esperienze lavorative, esperimenti e idee. Spiega i compromessi in modo concreto.', language: 'auto', tone: 'professional' },
    { id: 'research', name: 'Intervista di ricerca', context: 'Intervista esplorativa su esperienze e preferenze di utilizzo della tecnologia. Rispondi sinceramente; non fingere attività accademica o esperienze mai riportate.', language: 'auto', tone: 'conversational' },
    { id: 'free', name: 'Conversazione libera', context: 'Conversazione spontanea; segui argomento e lingua dell’interlocutore senza uno script. Mantieni uno stile naturale e conciso.', language: 'auto', tone: 'conversational' }
  ],
  selectedProfileId: 'full-stack'
}

function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Dati NEB Live non validi.')
  return value as Record<string, unknown>
}
function text(value: unknown, max: number, required = false): string {
  if (typeof value !== 'string' || value.length > max || (required && !value.trim())) throw new Error('Testo NEB Live mancante o troppo lungo.')
  return value
}
export function parseLiveProfile(value: unknown): LiveProfile {
  const v = object(value)
  if (typeof v.language !== 'string' || !['auto', 'it', 'en', 'ar'].includes(v.language) || typeof v.tone !== 'string' || !['professional', 'conversational'].includes(v.tone)) throw new Error('Lingua o tono NEB Live non validi.')
  return { id: text(v.id, 100, true), name: text(v.name, 120, true), context: text(v.context, 8000), language: v.language as LiveProfile['language'], tone: v.tone as LiveProfile['tone'] }
}
export function parseLiveLimits(value: unknown): LiveLimits {
  const v = object(value)
  if (typeof v.durationMinutes !== 'number' || !Number.isInteger(v.durationMinutes) || v.durationMinutes < 1 || v.durationMinutes > 180
    || typeof v.maxTurns !== 'number' || !Number.isInteger(v.maxTurns) || v.maxTurns < 1 || v.maxTurns > 500
    || typeof v.maxCostUsd !== 'number' || !Number.isFinite(v.maxCostUsd) || v.maxCostUsd < 0.1 || v.maxCostUsd > 20) {
    throw new Error('Limiti NEB Live non validi: durata 1–180 minuti, 1–500 turni, budget OpenRouter $0,10–$20.')
  }
  return { durationMinutes: v.durationMinutes, maxTurns: v.maxTurns, maxCostUsd: v.maxCostUsd }
}
export function parseLiveConfig(value: unknown): LiveConfig {
  const v = object(value)
  if (v.schemaVersion !== 1 || !Array.isArray(v.profiles) || !v.profiles.length || v.profiles.length > 30) throw new Error('Configurazione NEB Live non valida.')
  const profiles = v.profiles.map(parseLiveProfile)
  const selectedProfileId = text(v.selectedProfileId, 100, true)
  if (new Set(profiles.map((p) => p.id)).size !== profiles.length || !profiles.some((p) => p.id === selectedProfileId)) throw new Error('Profilo NEB Live duplicato o selezione mancante.')
  return { schemaVersion: 1, background: text(v.background, 40000), persona: text(v.persona, 20000), profiles, selectedProfileId, limits: parseLiveLimits(v.limits === undefined ? DEFAULT_LIVE_LIMITS : v.limits), ...(v.s2s === undefined ? {} : { s2s: parseGuidedContext(v.s2s) }), ...(v.speaker === undefined ? {} : { speaker: parseLiveSpeaker(v.speaker) }) }
}
function parseLiveSpeaker(value: unknown): LiveSpeaker {
  const v = object(value)
  if (typeof v.vocalTags !== 'boolean' || v.gender !== undefined && v.gender !== 'M' && v.gender !== 'F') throw new Error('Voce NEB Live non valida.')
  return { vocalTags: v.vocalTags, ...(v.gender ? { gender: v.gender as LiveSpeaker['gender'] } : {}) }
}
export function parseLiveTurnRequest(value: unknown): LiveTurnRequest {
  const v = object(value)
  if (v.opening !== undefined && typeof v.opening !== 'boolean') throw new Error('Apertura NEB Live non valida.')
  if (v.endOfTurn !== undefined && typeof v.endOfTurn !== 'boolean') throw new Error('Fine turno NEB Live non valida.')
  if (v.visualOnly !== undefined && typeof v.visualOnly !== 'boolean') throw new Error('Analisi allegati NEB Live non valida.')
  if (v.interrupting !== undefined && (typeof v.interrupting !== 'boolean' || v.opening || v.visualOnly)) throw new Error('Interruzione NEB Live non valida.')
  if (v.transcribeOnly !== undefined && (v.transcribeOnly !== true || !(v.audioPcm instanceof Uint8Array) || v.transcript !== undefined || v.opening || v.visualOnly || v.manualText !== undefined || v.interrupting)) throw new Error('Trascrizione NEB Live non valida.')
  if (v.heardBefore !== undefined && (typeof v.heardBefore !== 'string' || !v.heardBefore.trim() || v.heardBefore.length > 16000 || !(v.audioPcm instanceof Uint8Array) || v.transcribeOnly || v.manualText !== undefined)) throw new Error('Trascrizione parziale NEB Live non valida.')
  if (v.manualText !== undefined && (typeof v.manualText !== 'string' || !v.manualText.trim() || v.manualText.length > 4000 || !(v.audioPcm instanceof Uint8Array) || v.transcript !== undefined || v.opening || v.visualOnly)) throw new Error('Battuta manuale NEB Live non valida.')
  const materials = parseLiveMaterials(v.materials)
  const profile = parseLiveProfile(v.profile)
  const rewrite = v.rewriteText !== undefined
  if (rewrite && (profile.language === 'auto' || v.audioPcm !== undefined || v.transcript !== undefined
    || v.opening || v.visualOnly || v.s2s || materials.length || v.manualText !== undefined || v.endOfTurn || v.interrupting)) {
    throw new Error('Per rielaborare scegli una lingua e invia solo il testo del turno.')
  }
  const audio = v.audioPcm instanceof Uint8Array && v.audioPcm.length > 0 && v.audioPcm.length % 2 === 0 && v.audioPcm.length <= MAX_LIVE_AUDIO_BYTES
  const transcript = typeof v.transcript === 'string' && v.transcript.trim().length > 0 && v.transcript.length <= 16000
  if (!(rewrite || audio && v.transcript === undefined && !v.opening && !v.visualOnly || transcript && v.audioPcm === undefined && !v.opening && !v.visualOnly || v.opening === true && v.audioPcm === undefined && v.transcript === undefined && !v.visualOnly || v.visualOnly === true && materials.length > 0 && !v.opening && v.audioPcm === undefined && v.transcript === undefined)) throw new Error('Audio, trascrizione, allegati o apertura NEB Live non validi (massimo 180 secondi).')
  if (!Array.isArray(v.history) || v.history.length > 60) throw new Error('Cronologia NEB Live non valida.')
  const history = v.history.map((item): LiveHistoryItem => {
    const h = object(item)
    if (typeof h.role !== 'string' || !['neb', 'interlocutor'].includes(h.role) || h.partial !== undefined && typeof h.partial !== 'boolean') throw new Error('Turno NEB Live non valido.')
    return { role: h.role as LiveHistoryItem['role'], text: text(h.text, 16000, true), ...(h.partial !== undefined ? { partial: h.partial as boolean } : {}) }
  })
  return { requestId: text(v.requestId, 100, true), profile, background: text(v.background, 40000), persona: text(v.persona, 20000), history, ...(v.s2s === undefined ? {} : { s2s: parseGuidedTurn(v.s2s) }), ...(v.speaker === undefined ? {} : { speaker: parseLiveSpeaker(v.speaker) }),
    ...(rewrite ? { rewriteText: text(v.rewriteText, 4000, true).trim() } : {}),
    ...(audio ? { audioPcm: new Uint8Array(v.audioPcm as Uint8Array) } : {}), ...(transcript ? { transcript: v.transcript as string } : {}), ...(v.opening === true ? { opening: true } : {}), ...(v.endOfTurn !== undefined ? { endOfTurn: v.endOfTurn as boolean } : {}), ...(materials.length ? { materials } : {}), ...(v.visualOnly === true ? { visualOnly: true } : {}), ...(typeof v.manualText === 'string' ? { manualText: v.manualText.trim() } : {}), ...(v.interrupting === true ? { interrupting: true } : {}), ...(v.transcribeOnly === true ? { transcribeOnly: true } : {}), ...(typeof v.heardBefore === 'string' ? { heardBefore: v.heardBefore.trim() } : {}) }
}

export class LiveDecisionError extends Error {
  constructor(message: string, readonly transcript = '') { super(`Decisione NEB Live non valida: ${message}`) }
}
export function parseLiveDecision(content: string, opening = false): Omit<LiveDecision, 'costUsd' | 'qwenMs'> {
  let raw: unknown
  try { raw = JSON.parse(content) } catch { throw new LiveDecisionError('JSON non leggibile.') }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new LiveDecisionError('manca l’oggetto della decisione.')
  const v = raw as Record<string, unknown>
  const transcript = typeof v.transcript === 'string' && v.transcript.length <= 16000 ? v.transcript.trim() : ''
  const invalid = (reason: string): never => { throw new LiveDecisionError(reason, transcript) }
  if (typeof v.action !== 'string' || !['speak', 'wait', 'pause', 'complete'].includes(v.action)) invalid('azione sconosciuta.')
  if (typeof v.transcript !== 'string' || v.transcript.length > 16000 || typeof v.text !== 'string' || v.text.length > 4000 || typeof v.reason !== 'string' || !v.reason.trim() || v.reason.length > 1000) invalid('trascrizione, testo o motivazione mancanti o troppo lunghi.')
  const speech = (v.text as string).trim()
  if (v.action === 'speak' && !speech) invalid('testo della risposta NEB vuoto.')
  if (v.action === 'speak' && !opening && !transcript) invalid('trascrizione dell’interlocutore vuota.')
  if (v.action !== 'speak' && speech) invalid('il testo deve essere vuoto se non si parla.')
  if (v.action === 'complete' && !opening && !transcript) invalid('chiusura senza trascrizione.')
  return { action: v.action as LiveDecision['action'], transcript, text: speech, reason: (v.reason as string).trim() }
}
