import { agreeFirstPerson } from '../../../shared/liveGender'
import type { LiveProfile, RewriteLanguage } from '../../../shared/live'
import { DEFAULT_LIVE_LIMITS, MAX_LIVE_AUDIO_BYTES, liveReasoningTimeoutMs, parseLiveConfig, parseLiveLimits, type LiveLimits, type LiveConfig, type LiveDecision, type LiveHistoryItem, type LiveTextEvent, type LiveTurnRequest } from '../../../shared/live'
import { parseLiveMaterials, type LiveMaterial } from '../../../shared/liveMaterials'
import type { SpeechTimingMetadata } from '../../../shared/speechMetrics'
import { responseBreakdown, type TimingBreakdown } from './timingMetrics'
import { LiveSegmentQueue } from './segmentQueue'

export type LivePhase = 'idle' | 'listening' | 'thinking' | 'ready' | 'preparing-voice' | 'speaking' | 'paused' | 'stopped' | 'completed'
/** interruptMs: how long the other side must speak over NEB before NEB yields the turn. */
export interface LiveOptions { silenceMs: number; responseTimeoutMs: number; maxDurationMs: number; maxTurns: number; maxCostUsd: number; interruptMs: number }
export const DEFAULT_LIVE_OPTIONS: LiveOptions = { silenceMs: 1500, interruptMs: 1200, responseTimeoutMs: 60000, maxDurationMs: DEFAULT_LIVE_LIMITS.durationMinutes * 60000, maxTurns: DEFAULT_LIVE_LIMITS.maxTurns, maxCostUsd: DEFAULT_LIVE_LIMITS.maxCostUsd }
/** endMs: when NEB's voice finished playing this line, on the same clock as atMs. */
export interface LiveUtterance extends LiveHistoryItem { id: string; atMs: number; endMs?: number }
export interface LiveLog { atMs: number; kind: string; text: string; costUsd?: number | null; qwenMs?: number; qwenSteps?: LiveDecision['qwenSteps']; durationMs?: number; providerId?: SpeechTimingMetadata['providerId']; modelId?: string; ttsEstimatedCostUsd?: number | null; responseId?: string; turnNumber?: number; breakdown?: TimingBreakdown | null }
export type LiveTimingRecorder = (kind: 'voice-first-chunk' | 'voice-generation', durationMs: number, metadata?: SpeechTimingMetadata) => void
export interface LiveSnapshot {
  composing?: boolean
  phase: LivePhase; message: string; turns: number; costUsd: number; costKnown: boolean; level: number; nextText: string
  history: LiveUtterance[]; log: LiveLog[]; startedAt: number
  /** When the session last stopped being active (pause, end), so a pause before Termina is not conversation time. */
  stoppedAt: number | null
  materials: LiveMaterial[]
}
export function liveElapsedMs(snapshot: Pick<LiveSnapshot, 'startedAt' | 'stoppedAt'>, now: number): number { return Math.max(0, (snapshot.stoppedAt ?? now) - snapshot.startedAt) }
// Long replies are transcribed in pieces while they last, so the end of the turn leaves only the tail.
const CHUNK_BYTES = 12 * 32000
interface Dependencies {
  now(): number
  decide(request: LiveTurnRequest, signal: AbortSignal, onText: (event: LiveTextEvent) => void): Promise<LiveDecision>
  speak(text: string, signal: AbortSignal, onStarted: () => boolean, timing: LiveTimingRecorder, language?: LiveProfile['language']): Promise<void>
  /** Speaks a reply while it is still being written; without it NEB waits for the complete decision. */
  speakSegments?(segments: AsyncIterable<string>, signal: AbortSignal, onStarted: () => boolean, timing: LiveTimingRecorder, language?: LiveProfile['language']): Promise<void>
  /** Transcription beside the live turn (never cancelling it); without it long replies are sent whole. */
  transcribe?(request: LiveTurnRequest, signal: AbortSignal): Promise<LiveDecision>
  changed(snapshot: LiveSnapshot): void
}

/** Owns free turn-taking; browser capture and synthesis are injected. */
export class LiveController {
  snapshot: LiveSnapshot = { phase: 'idle', message: 'Pronto per una conversazione libera.', turns: 0, costUsd: 0, costKnown: true, level: 0, nextText: '', history: [], log: [], startedAt: 0, stoppedAt: null, materials: [] }
  private config!: LiveConfig
  private options = DEFAULT_LIVE_OPTIONS
  private session = 0
  private serial = 0
  private operation: AbortController | null = null
  private playing: LiveUtterance | null = null
  private stream: LiveSegmentQueue | null = null
  private proposal: LiveDecision | null = null
  private proposalAt = 0
  private phaseAt = 0
  private remoteTurnId: string | null = null
  private voiceRetries = 0
  private playbackRequeued = false
  private lastPacketAt = 0
  private lastPublishAt = 0
  private frames: Uint8Array[] = []
  private bytes = 0
  private preRoll: Uint8Array[] = []
  private audioMs = 0
  private lastVoiceMs = -Infinity
  private lastSpeechAt: number | null = null
  private segmentStartMs = 0
  private voiceFrames = 0
  private voiceVersion = 0
  private analyzedVersion = 0
  private trailingFrames = 0
  private reasoningTimeoutMs = liveReasoningTimeoutMs()
  private waitingAt: number | null = null
  private waitRechecked = false
  private retryableAudio = false
  private decisionTiming: { startedAt: number; completedAt: number } | null = null
  /** The user took the floor (typed line or Rispondi ora): the other side talking over NEB must not take it back. */
  private floorTaken = false
  private chunks: Promise<string | null>[] = []
  private chunkedBytes = 0
  private voicedSinceChunk = 0
  private transcriptions = 0
  /** Ending after the other side's current reply, which is then transcribed into the record. */
  private closing: { promise: Promise<void>; resolve(): void; limit: string | null; since: number; transcribing: boolean } | null = null

  constructor(private readonly dependencies: Dependencies) {}
  get active(): boolean { return ['listening', 'thinking', 'ready', 'preparing-voice', 'speaking'].includes(this.snapshot.phase) }
  get locked(): boolean { return this.active || this.snapshot.phase === 'paused' }
  get limits(): LiveLimits { return { durationMinutes: this.options.maxDurationMs / 60000, maxTurns: this.options.maxTurns, maxCostUsd: this.options.maxCostUsd } }
  // Available while the other side is still talking: answering then cuts them off where they are.
  get canRespond(): boolean { return this.closing ? false : this.snapshot.phase === 'listening' ? this.voiceVersion > 0 && this.bytes > 0 || this.snapshot.materials.length > 0 : ['thinking', 'ready', 'preparing-voice'].includes(this.snapshot.phase) && !this.floorTaken }
  recordTiming(kind: 'avatar-connect' | 'voice-first-chunk' | 'voice-generation', durationMs: number, metadata?: SpeechTimingMetadata, responseId?: string): void {
    if (!this.active || !Number.isFinite(durationMs) || durationMs < 0) return
    this.log(kind, kind === 'avatar-connect' ? 'Avatar collegato prima della conversazione.' : kind === 'voice-generation' ? 'Generazione vocale completata.' : 'Primo blocco audio generato ricevuto.', { durationMs: Math.round(durationMs), ...(responseId ? { responseId } : {}), ...(metadata ? {providerId:metadata.providerId,modelId:metadata.modelId,...(metadata.ttsEstimatedCostUsd !== undefined ? {ttsEstimatedCostUsd:metadata.ttsEstimatedCostUsd} : {})} : {}) }); this.publish()
  }

  /** Answers now from what has been heard so far, even if the other speaker is mid-sentence. */
  respondNow(): void {
    if (!this.canRespond || !this.withinLimits()) return
    this.floorTaken = true
    if (this.snapshot.phase !== 'listening') {
      // A reply is already on its way: it now plays as soon as it is ready, without waiting for silence.
      this.log('manual-response', 'Risposta richiesta dall’utente: NEB parla appena la risposta è pronta.')
      if (this.snapshot.phase === 'ready' && this.proposal) { const proposal = this.proposal; this.proposal = null; void this.speak(proposal) }
      return
    }
    // Voice within the last 0.7 s means mid-sentence; a longer gap may be the natural end of the turn.
    const interrupting = this.voiceVersion > 0 && this.audioMs - this.lastVoiceMs < 700
    this.log('manual-response', interrupting ? 'Risposta richiesta dall’utente: l’interlocutore viene interrotto.' : 'Risposta richiesta dall’utente.')
    void this.reason(false, true, !(this.voiceVersion > 0 && this.bytes > 0), interrupting)
  }

  beginManual(): void {
    if (!this.active || this.snapshot.composing || this.closing || !this.withinLimits()) return
    // Let cancellation resume an unanswered question. Never restart a line already heard.
    if (['thinking', 'ready', 'preparing-voice'].includes(this.snapshot.phase) && this.voiceVersion > 0) {
      this.analyzedVersion = this.voiceVersion - 1
    }
    this.cancel()
    this.snapshot.composing = true
    this.phase('listening', 'Intervento manuale · risposte automatiche sospese.')
  }

  cancelManual(): void {
    if (!this.snapshot.composing) return
    this.cancel()
    this.phase('listening', 'Ascolto l’interlocutore.')
  }

  async submitManual(value: string, language?: RewriteLanguage): Promise<void> {
    if (!this.snapshot.composing || this.operation || !this.withinLimits()) return
    if (!value.trim() || value.length > 4000) throw new Error('Scrivi da 1 a 4000 caratteri.')
    if (!language) {
      this.sayNow(value, 'auto')
      return
    }
    const operation = new AbortController()
    this.operation = operation
    const session = this.session
    try {
      const result = await this.dependencies.decide({
        requestId: `live-${session}-rewrite-${++this.serial}`, rewriteText: value,
        profile: { ...this.profile, language }, speaker: this.config.speaker,
        history: this.snapshot.history.slice(-6).map(({ role, text, partial }) => ({ role, text, partial })),
        background: '', persona: ''
      }, operation.signal, () => undefined)
      if (session !== this.session) return
      this.addCost(result)
      if (result.costUsd === null) this.snapshot.costKnown = false
      this.log('rewrite', 'Rielaborazione intervento manuale.', { costUsd: result.costUsd, qwenMs: result.qwenMs })
      this.publish()
      if (operation.signal.aborted || !this.withinLimits()) return
      if (result.action !== 'speak' || !result.text.trim() || result.text.length > 4000) {
        throw new Error(result.reason || 'Rielaborazione non riuscita. Riprova.')
      }
      this.sayNow(result.text, language)
    } finally {
      if (this.operation === operation) this.operation = null
    }
  }

  /**
   * Speaks the user's own words now, even over the other speaker, and drops any reply in preparation.
   * What the other side said before the cut is transcribed in parallel and placed before the line.
   */
  sayNow(value: string, turnLanguage?: LiveProfile['language']): void {
    const typed = value.trim()
    if (!this.active || this.closing || !typed || typed.length > 4000) return
    const language = this.profile.language
    const text = turnLanguage ? value : language === 'en' || language === 'ar' ? typed : agreeFirstPerson(typed, this.config.speaker?.gender)
    const heard = this.voiceVersion > 0 && this.bytes > 0 ? this.pendingAudio() : null
    const shownId = this.remoteTurnId, cut = this.audioMs - this.lastVoiceMs < this.options.silenceMs
    this.cancel()
    this.log('manual', 'Battuta scritta dall’utente: NEB la pronuncia subito.')
    const decision: LiveDecision = { action: 'speak', transcript: '', text, reason: 'Battuta scritta dall’utente.', costUsd: 0, qwenMs: 0 }
    const token = ++this.serial
    const operation = new AbortController(); this.operation = operation
    this.voiceRetries = 0; this.proposal = decision; this.decisionTiming = null; this.floorTaken = true
    const at = Math.max(0, this.dependencies.now() - this.snapshot.startedAt)
    void this.voice({ decision }, token, operation, false, true, turnLanguage)
    if (heard) void this.transcribeBefore(heard, text, shownId, at, cut)
  }

  /** Keeps the interrupted turn: updates the transcript already shown, or inserts it before the typed line. */
  private async transcribeBefore(pcm: Uint8Array, text: string, shownId: string | null, at: number, cut: boolean): Promise<void> {
    const session = this.session
    const history = this.snapshot.history.filter((item) => item.id !== shownId).slice(-60).map(({ role, text, partial }) => ({ role, text, ...(partial ? { partial: true } : {}) }))
    try {
      const result = this.dependencies.transcribe
        ? await this.transcribeAudio(this.transcriptionRequest(pcm, 'manual'))
        : await this.dependencies.decide({ requestId: `live-${session}-manual-${this.serial}`, profile: { ...this.profile }, background: this.config.background, persona: this.config.persona,
        ...(this.config.speaker ? { speaker: { ...this.config.speaker } } : {}), history, audioPcm: pcm, manualText: text }, new AbortController().signal, () => undefined)
      if (session !== this.session) return
      if (typeof result.costUsd === 'number' && Number.isFinite(result.costUsd) && result.costUsd >= 0) this.snapshot.costUsd += result.costUsd
      const heard = result.transcript.trim()
      if (!heard) return
      if (shownId && this.snapshot.history.some((item) => item.id === shownId)) this.snapshot.history = this.snapshot.history.map((item) => item.id === shownId ? { ...item, text: heard } : item)
      else {
        const index = this.snapshot.history.findIndex((item) => item.manual && item.text === text && item.atMs >= at)
        const item: LiveUtterance = { id: `live-${session}-manual-q${this.snapshot.history.length}`, atMs: index < 0 ? at : this.snapshot.history[index].atMs, role: 'interlocutor', text: heard, ...(cut ? { partial: true } : {}) }
        const next = [...this.snapshot.history]; next.splice(index < 0 ? next.length : index, 0, item)
        this.snapshot.history = next.slice(-200)
      }
      this.publish()
    } catch (error) {
      if (session === this.session) this.log('manual-transcript', `Trascrizione del modello interrotto non riuscita: ${error instanceof Error ? error.message : 'errore'}`)
    }
  }

  /** The buffered audio from byte `from` on, without the end-of-turn silence beyond a short tail. */
  private pendingAudio(from = 0): Uint8Array {
    const silentFrames = Math.max(0, this.trailingFrames - 3)
    const pcm = new Uint8Array(Math.max(0, this.bytes - silentFrames * 3200 - from))
    let skipped = 0, offset = 0
    for (const frame of this.frames) {
      if (offset >= pcm.length) break
      if (skipped + frame.length <= from) { skipped += frame.length; continue }
      const part = frame.subarray(Math.max(0, from - skipped)); skipped += frame.length
      pcm.set(part.subarray(0, pcm.length - offset), offset); offset += part.length
    }
    return pcm
  }

  private transcriptionRequest(pcm: Uint8Array, tag: string): LiveTurnRequest {
    return { requestId: `live-${this.session}-${tag}-${++this.transcriptions}`, profile: { ...this.profile }, background: this.config.background, persona: this.config.persona, history: [], audioPcm: pcm, transcribeOnly: true }
  }
  private transcribeAudio(request: LiveTurnRequest): Promise<LiveDecision> {
    const signal = new AbortController().signal
    return this.dependencies.transcribe ? this.dependencies.transcribe(request, signal) : this.dependencies.decide(request, signal, () => undefined)
  }
  private addCost(result: LiveDecision): void {
    if (typeof result.costUsd === 'number' && Number.isFinite(result.costUsd) && result.costUsd >= 0) this.snapshot.costUsd += result.costUsd
  }
  /** Sends what the other side said up to this pause, so the end of a long reply leaves only the tail. */
  private transcribeChunk(): void {
    const pcm = this.pendingAudio(this.chunkedBytes), session = this.session
    this.chunkedBytes = this.bytes; this.voicedSinceChunk = 0
    this.chunks.push(this.transcribeAudio(this.transcriptionRequest(pcm, 'chunk')).then((result) => {
      if (session === this.session) this.addCost(result)
      return result.retryable ? null : result.transcript.trim()
    }, () => null))
  }

  /** Ends after the other side's current reply and transcribes it, so the record keeps the last turn. */
  finishAfterReply(): Promise<void> { return this.beginClosing(null) }
  private beginClosing(limit: string | null): Promise<void> {
    if (this.closing) return this.closing.promise
    if (!this.active || this.snapshot.phase === 'speaking' || !(this.voiceVersion > 0 && this.bytes > 0)) return Promise.resolve()
    let resolve!: () => void
    const promise = new Promise<void>((done) => { resolve = done })
    this.cancel()
    this.closing = { promise, resolve, limit, since: this.dependencies.now(), transcribing: false }
    this.log('closing', limit ? 'Limite di durata: attendo la fine della risposta del modello.' : 'Chiusura richiesta: attendo la fine della risposta del modello.')
    this.phase('listening', limit ? `${limit} Attendo la fine della risposta del modello e la trascrivo.` : 'Chiusura: attendo che il modello finisca e trascrivo la sua ultima risposta.')
    return promise
  }
  private tickClosing(now: number): void {
    const closing = this.closing!
    if (closing.transcribing) return
    const silent = this.audioMs - this.lastVoiceMs >= this.options.silenceMs
    // Waits for the reply to end, but never for longer than a reply could reasonably last.
    if (!silent && now - closing.since < 90000 && now - this.lastPacketAt < 5000) return
    closing.transcribing = true
    const pcm = this.pendingAudio(), shownId = this.remoteTurnId, session = this.session
    void this.transcribeAudio(this.transcriptionRequest(pcm, 'final')).then((result) => {
      if (session !== this.session) return
      this.addCost(result)
      const heard = result.transcript.trim()
      if (!heard) return
      // A reply still going after the wait was cut by the end of the session.
      const cut = silent ? {} : { partial: true }
      const id = shownId && this.snapshot.history.some((item) => item.id === shownId) ? shownId : this.addHistory('interlocutor', heard).id
      this.snapshot.history = this.snapshot.history.map((item) => item.id === id ? { ...item, text: heard, ...cut } : item)
      this.publish()
    }, (error: unknown) => { if (session === this.session) this.log('closing', `Trascrizione dell’ultima risposta non riuscita: ${error instanceof Error ? error.message : 'errore'}`) })
      .finally(() => { if (this.closing === closing) this.endClosing() })
  }
  private endClosing(): void {
    const closing = this.closing
    if (!closing) return
    this.closing = null
    this.resetAudio()
    if (closing.limit) this.pause(closing.limit)
    else { this.log('closing', 'Ultima risposta del modello trascritta.'); this.phase('completed', 'Conversazione chiusa: ultima risposta del modello trascritta.') }
    closing.resolve()
  }
  private settleClosing(): void { const closing = this.closing; this.closing = null; closing?.resolve() }

  addMaterial(value: LiveMaterial): void { this.setMaterials([...this.snapshot.materials, value]) }
  removeMaterial(id: string): void { this.setMaterials(this.snapshot.materials.filter((item) => item.id !== id)) }
  private setMaterials(value: LiveMaterial[]): void {
    this.snapshot.materials = parseLiveMaterials(value)
    this.log('materials', `Contesto aggiornato · ${this.snapshot.materials.length} allegati.`)
    if (['thinking', 'ready', 'preparing-voice'].includes(this.snapshot.phase)) {
      // No speech has started: replace the obsolete proposal without pausing capture.
      this.cancel()
      const hasQuestion = this.voiceVersion > 0 && this.bytes > 0
      this.analyzedVersion = hasQuestion ? Math.max(0, this.voiceVersion - 1) : this.voiceVersion
      this.phase('listening', 'Contesto aggiornato · rielaboro la domanda acquisita.')
      if (!hasQuestion && this.snapshot.materials.length) void this.reason(false, true, true)
    } else this.publish() // Speech already playing finishes; new context joins the next turn.
  }

  start(config: LiveConfig, opening: boolean, options: Partial<LiveOptions> = {}): void {
    if (this.locked) throw new Error('Ferma la conversazione precedente prima di avviarne una nuova.')
    const parsed = parseLiveConfig(config)
    const limits = parsed.limits ?? DEFAULT_LIVE_LIMITS
    const next = { ...DEFAULT_LIVE_OPTIONS, maxDurationMs: limits.durationMinutes * 60000, maxTurns: limits.maxTurns, maxCostUsd: limits.maxCostUsd, ...options }
    if (typeof opening !== 'boolean' || Object.values(next).some((value) => !Number.isFinite(value) || value <= 0) || next.silenceMs < 1000 || next.silenceMs > 5000 || next.interruptMs < 600 || next.interruptMs > 5000 || !Number.isInteger(next.maxTurns) || next.maxTurns > 500) throw new Error('Limiti della conversazione non validi.')
    this.config = structuredClone(parsed)
    this.options = next
    this.cancel(); this.session++
    const now = this.dependencies.now()
    this.settleClosing()
    this.snapshot = { phase: 'idle', message: '', turns: 0, costUsd: 0, costKnown: true, level: 0, nextText: '', history: [], log: [], startedAt: now, stoppedAt: null, materials: this.snapshot.materials }
    this.lastPacketAt = now
    this.resetAudio()
    this.log('session', `Conversazione avviata · ${this.profile.name}.`)
    this.phase('listening', 'Ascolto l’interlocutore.')
    if (opening) void this.reason(true)
  }

  feed(pcm: Uint8Array): void {
    this.lastPacketAt = this.dependencies.now()
    if (!this.active) return
    if (!(pcm instanceof Uint8Array) || pcm.length !== 3200) { this.pause('Pacchetto audio non valido.'); return }
    const view = new DataView(pcm.buffer, pcm.byteOffset, pcm.byteLength)
    let sum = 0
    for (let i = 0; i < pcm.length; i += 2) { const value = view.getInt16(i, true) / 32768; sum += value * value }
    this.snapshot.level = Math.sqrt(sum / 1600)
    this.audioMs += 100
    const voiced = this.snapshot.level >= 0.008
    if (voiced) {
      this.trailingFrames = 0
      if (this.audioMs - this.lastVoiceMs > 300) { this.voiceFrames = 0; this.segmentStartMs = this.audioMs - 100 }
      this.voiceFrames++
      this.lastVoiceMs = this.audioMs
      this.lastSpeechAt = this.dependencies.now()
      this.voicedSinceChunk++
      if (!this.frames.length) { this.frames = this.preRoll.map((frame) => Uint8Array.from(frame)); this.bytes = this.frames.reduce((n, frame) => n + frame.length, 0) }
      if (this.voiceFrames >= 2) {
        this.waitingAt = null; this.waitRechecked = false
        this.playbackRequeued = false
        this.voiceVersion++
        // A typed line is not a proposal to withdraw: it starts over the other speaker on purpose.
        if (!this.floorTaken && ['thinking', 'ready', 'preparing-voice'].includes(this.snapshot.phase)) {
          this.cancel(); this.log('resumed', 'L’interlocutore parla: risposta precedente scartata.'); this.phase('listening', 'L’interlocutore continua · ascolto.')
        } else if (this.snapshot.phase === 'speaking' && !this.floorTaken && this.voiceFrames >= this.options.interruptMs / 100 && this.audioMs - this.segmentStartMs >= this.options.interruptMs) {
          this.cancel(); this.log('interruption', 'L’interlocutore ha interrotto NEB.'); this.phase('listening', 'Interruzione · ascolto l’interlocutore.')
        }
      }
    }
    // Retain internal pauses, but never accumulate the silence spent waiting for Qwen/Gemini.
    if ((this.frames.length || voiced) && (voiced || this.trailingFrames < Math.ceil(this.options.silenceMs / 100))) {
      if (this.bytes + pcm.length > MAX_LIVE_AUDIO_BYTES) {
        if (voiced) { this.pause('Intervento oltre 3 minuti: prendi il controllo o riprendi l’ascolto.'); return }
      } else {
        this.frames.push(Uint8Array.from(pcm)); this.bytes += pcm.length
        if (!voiced) this.trailingFrames++
      }
    }
    // A pause of 0.3 s inside a long reply is a clean place to cut.
    if (this.dependencies.transcribe && !this.closing && this.snapshot.phase === 'listening' && this.trailingFrames === 3 && this.bytes - this.chunkedBytes >= CHUNK_BYTES) this.transcribeChunk()
    if (this.snapshot.phase === 'speaking' && this.voiceFrames && this.audioMs - this.lastVoiceMs >= 400) this.resetAudio()
    this.preRoll.push(Uint8Array.from(pcm)); if (this.preRoll.length > 3) this.preRoll.shift()
    if (this.dependencies.now() - this.lastPublishAt >= 500) this.publish()
  }

  tick(): void {
    if (!this.active) return
    const now = this.dependencies.now()
    if (this.closing) { this.tickClosing(now); return }
    if (!this.withinLimits()) return
    if (now - this.lastPacketAt > 5000) { this.pause('Flusso audio assente da 5 secondi: riavvia l’ascolto della scheda.', true); return }
    // A short delivery gap is neither a disconnect nor observed end-of-turn silence.
    if (now - this.lastPacketAt > 1500) return
    if (this.snapshot.composing) return
    if (this.snapshot.phase === 'thinking' && now - this.phaseAt >= this.reasoningTimeoutMs) { this.recoverReason(`Qwen non ha risposto entro ${this.reasoningTimeoutMs / 1000} secondi.`); return }
    if (this.snapshot.phase === 'preparing-voice' && now - this.phaseAt >= this.options.responseTimeoutMs) {
      const pending = this.proposal
      if (pending) this.recoverVoice(pending, 'La voce non ha prodotto audio entro il tempo previsto.')
      else if (this.stream) this.recoverStreamedVoice('La voce non ha prodotto audio entro il tempo previsto.')
      return
    }
    if (this.snapshot.phase === 'listening') {
      if (this.voiceVersion > this.analyzedVersion && this.audioMs - this.lastVoiceMs >= this.options.silenceMs) void this.reason(false)
      else if (this.waitingAt !== null && !this.waitRechecked && now - this.waitingAt >= 5000 && this.audioMs - this.lastVoiceMs >= 8000) {
        this.log('end-of-turn', 'Silenzio prolungato: rivaluto la domanda senza attendere nuovo audio.'); void this.reason(false, true)
      }
    } else if (this.snapshot.phase === 'ready' && this.proposal && now >= this.proposalAt && (this.floorTaken || this.audioMs - this.lastVoiceMs >= this.options.silenceMs)) {
      const proposal = this.proposal; this.proposal = null; void this.speak(proposal)
    }
  }

  pause(message = 'Conversazione in pausa. Puoi prendere la parola.', retainAudio = false): void {
    if (!this.locked) return
    this.settleClosing()
    this.retryableAudio = retainAudio && this.bytes > 0 && this.voiceVersion > 0
    this.cancel(); this.log('pause', message); this.phase('paused', message)
  }
  resume(): void {
    if (this.snapshot.phase !== 'paused' || !this.withinLimits()) return
    if (!this.retryableAudio) this.resetAudio()
    else { this.analyzedVersion = this.voiceVersion; this.waitingAt = null; this.waitRechecked = true; this.retryableAudio = false }
    this.lastPacketAt = this.dependencies.now()
    this.log('resume', 'Ascolto ripreso; nessuna risposta ripetuta automaticamente.'); this.phase('listening', 'Ascolto ripreso.')
  }
  updateLimits(value: LiveLimits): void {
    if (this.snapshot.phase !== 'paused') throw new Error('Metti in pausa la conversazione prima di cambiarne i limiti.')
    const limits = parseLiveLimits(value)
    this.options = { ...this.options, maxDurationMs: limits.durationMinutes * 60000, maxTurns: limits.maxTurns, maxCostUsd: limits.maxCostUsd }
    this.log('limits', `Limiti aggiornati: ${limits.durationMinutes} minuti, ${limits.maxTurns} turni, $${limits.maxCostUsd} OpenRouter.`)
    this.publish()
  }
  stop(): void {
    this.settleClosing(); this.cancel(); this.resetAudio()
    if (this.snapshot.phase !== 'idle') { this.log('stop', 'Conversazione fermata.'); this.phase('stopped', 'NEB Live fermato.') }
  }
  reset(): void {
    this.settleClosing(); this.cancel(); this.session++; this.resetAudio()
    this.snapshot = { phase: 'idle', message: 'Nuova conversazione pronta.', turns: 0, costUsd: 0, costKnown: true, level: 0, nextText: '', history: [], log: [], startedAt: 0, stoppedAt: null, materials: [] }
    this.publish()
  }

  private get profile() { return this.config.profiles.find((profile) => profile.id === this.config.selectedProfileId)! }
  private withinLimits(): boolean {
    if (this.closing) return false
    const overTime = this.dependencies.now() - this.snapshot.startedAt >= this.options.maxDurationMs && this.snapshot.phase !== 'speaking'
    const reason = this.snapshot.costUsd >= this.options.maxCostUsd ? 'Limite di costo OpenRouter raggiunto. Aumentalo in Configura → Dettagli, salva e riprendi.'
      : this.snapshot.turns >= this.options.maxTurns && this.snapshot.phase !== 'speaking' ? 'Limite di interventi NEB raggiunto. Aumentalo in Configura → Dettagli, salva e riprendi.'
      // Like the turn limit, the time limit lets a reply already playing finish instead of cutting it.
      : overTime ? (this.config.s2s ? `Durata massima dello scenario raggiunta (${Math.round(this.options.maxDurationMs / 60000)} min): termina il modello.` : 'Limite di durata raggiunto. Aumentalo in Configura → Dettagli, salva e riprendi.') : ''
    if (!reason) return true
    // The model's last reply belongs to a guided run's record: let it finish, then transcribe it.
    if (overTime && this.config.s2s && this.voiceVersion > 0 && this.bytes > 0) { void this.beginClosing(reason); return false }
    this.pause(reason); return false
  }

  private async reason(opening: boolean, endOfTurn = false, visualOnly = false, interrupting = false): Promise<void> {
    const startedAt = this.dependencies.now()
    this.decisionTiming = null
    const token = ++this.serial, session = this.session
    const operation = new AbortController(); this.operation = operation
    // Pieces already transcribed while the other side spoke leave only the tail to send.
    const chunks = opening || visualOnly ? [] : this.chunks.slice(), tailVoiced = this.voicedSinceChunk
    // End-of-turn silence is useful locally, but only a short tail is needed by Qwen.
    let pcm = this.pendingAudio(chunks.length ? this.chunkedBytes : 0)
    this.analyzedVersion = this.voiceVersion
    this.waitingAt = null
    if (endOfTurn) this.waitRechecked = true
    this.reasoningTimeoutMs = Math.max(liveReasoningTimeoutMs(opening || visualOnly ? 0 : pcm.length), this.snapshot.materials.some((item) => item.kind === 'image') ? 60000 : 0)
    this.phase('thinking', opening ? 'Preparo una presentazione nel tuo stile…' : visualOnly ? 'Qwen analizza gli allegati e l’ultima domanda…' : `Domanda acquisita · ${(pcm.length / 32000).toFixed(1)} s. Qwen prepara la risposta…`)
    this.log('reasoning-start', `Richiesta Qwen · ${(pcm.length / 32000).toFixed(1)} s di audio.`)
    const turn: { stream: LiveSegmentQueue | null; transcriptShown: boolean } = { stream: null, transcriptShown: false }
    const current = () => session === this.session && token === this.serial && !operation.signal.aborted && this.active
    let heardBefore = '', textOnly = false
    const heard = (tail: string): string => textOnly || !heardBefore ? tail.trim() : `${heardBefore} ${tail}`.trim()
    const onText = (event: LiveTextEvent): void => {
      if (!current()) return
      if ('transcript' in event) {
        if (event.transcript.trim() && !opening && !visualOnly) { this.showTranscript(heard(event.transcript), interrupting); turn.transcriptShown = true; this.publish() }
        return
      }
      if (turn.stream) { turn.stream.push(event.segment); this.updatePlaying(turn.stream.text); return }
      if (!this.dependencies.speakSegments || this.snapshot.phase !== 'thinking' || !this.withinLimits()) return
      // Speak the first validated sentence now; Qwen keeps writing the rest.
      const stream = new LiveSegmentQueue(); stream.push(event.segment); turn.stream = stream
      this.decisionTiming = { startedAt, completedAt: this.dependencies.now() }
      this.log('stream-start', 'Prima frase di Qwen ricevuta: avvio la voce mentre la risposta continua.')
      // A repaired reply carries no transcript event, but it still answers the question just heard.
      void this.voice({ stream }, token, operation, !opening && !visualOnly, false, event.speechLanguage)
    }
    try {
      if (chunks.length) {
        const texts = await Promise.all(chunks)
        if (!current()) return
        if (texts.some((text) => text === null)) { pcm = this.pendingAudio(); this.log('transcription', 'Trascrizione a pezzi non riuscita: invio l’intervento completo.') }
        else {
          heardBefore = texts.filter(Boolean).join(' ')
          // A short confirmation or follow-up can fit in two audio packets.
          textOnly = Boolean(heardBefore) && tailVoiced < 2
        }
      }
      const source = opening ? { opening: true } : visualOnly ? { visualOnly: true } : textOnly ? { transcript: heardBefore } : { audioPcm: pcm, ...(heardBefore ? { heardBefore } : {}) }
      const result = await this.dependencies.decide({ requestId: `live-${session}-${token}`, profile: { ...this.profile }, background: this.config.background, persona: this.config.persona,
        ...(this.config.speaker ? { speaker: { ...this.config.speaker } } : {}),
        ...(this.config.s2s ? { s2s: { ...this.config.s2s, elapsedSeconds: Math.max(0, (this.dependencies.now() - this.snapshot.startedAt) / 1000), userTurns: this.snapshot.history.filter(item => item.role === 'neb').length } } : {}),
        history: this.snapshot.history.filter((item) => visualOnly || item.id !== this.remoteTurnId).slice(-60).map(({ role, text, partial }) => ({ role, text, ...(partial ? { partial: true } : {}) })), ...source, ...(endOfTurn ? { endOfTurn: true } : {}), ...(interrupting ? { interrupting: true } : {}), ...(this.snapshot.materials.length ? { materials: [...this.snapshot.materials] } : {}) }, operation.signal, onText)
      if (session !== this.session) return
      if (result.costUsd === null || !Number.isFinite(result.costUsd) || result.costUsd < 0) {
        if (this.snapshot.costKnown) this.log('accounting', 'Costo OpenRouter parziale: alcuni importi non sono disponibili. Il budget controlla soltanto i costi ricevuti.')
        this.snapshot.costKnown = false
        if (typeof result.knownCostUsd === 'number' && Number.isFinite(result.knownCostUsd) && result.knownCostUsd >= 0) this.snapshot.costUsd += result.knownCostUsd
      }
      else this.snapshot.costUsd += result.costUsd
      const accepted = token === this.serial && !operation.signal.aborted
      this.log(accepted ? 'decision' : 'discarded', result.reason, { costUsd: result.costUsd, qwenMs: result.qwenMs, ...(result.qwenSteps ? { qwenSteps: result.qwenSteps } : {}) })
      if (result.repairAttempted) this.log('repair', `Decisione Qwen incompleta: ${result.validationIssue ?? 'correzione tentata sulla stessa domanda.'}`)
      if (!accepted) { turn.stream?.close(); if (this.active) this.withinLimits(); this.publish(); return }
      if (turn.stream) {
        // The voice already owns this operation and returns to listening once the queue drains.
        const queue = turn.stream
        if (!turn.transcriptShown && heard(result.transcript)) this.insertTranscriptBeforePlaying(heard(result.transcript), interrupting)
        if (result.action === 'speak') queue.finish(result.text)
        else queue.close()
        this.updatePlaying(queue.text); this.publish()
        return
      }
      this.operation = null
      if (heard(result.transcript)) this.showTranscript(heard(result.transcript), interrupting)
      if (!this.withinLimits()) return
      if (result.action === 'pause') { this.pause(result.reason, true); return }
      if (result.action === 'wait') {
        if (result.retryable) {
          this.waitingAt = this.voiceVersion > 0 && this.bytes > 0 && !this.waitRechecked ? this.dependencies.now() : null
          this.phase('listening', this.waitingAt !== null ? 'Qwen non ha completato la risposta · riprovo automaticamente dopo il silenzio.' : 'Qwen non ha completato la risposta · domanda conservata. Premi Rispondi ora o continua a parlare.')
          return
        }
        if (heard(result.transcript)) this.waitingAt = this.dependencies.now()
        else this.resetAudio() // No speech was recognized: do not re-upload noise or laughter.
        this.phase('listening', endOfTurn ? 'Qwen attende ancora: puoi premere Rispondi ora o continuare la domanda.' : 'Intervento incompleto · ascolto; rivaluto se il silenzio continua.')
        return
      }
      if (result.action === 'complete') {
        this.phase('completed', 'Conversazione conclusa.'); return
      }
      if (result.action !== 'speak' || !result.text.trim() || !opening && !visualOnly && !heard(result.transcript)) { this.pause('Risposta Qwen non valida.'); return }
      this.voiceRetries = 0
      this.decisionTiming = { startedAt, completedAt: this.dependencies.now() }
      this.proposal = result; this.proposalAt = this.dependencies.now(); this.snapshot.nextText = result.text
      this.phase('ready', 'Risposta pronta · verifico che l’interlocutore abbia finito.')
    } catch (error) {
      // Sentences already playing finish; the reply simply ends where Qwen stopped.
      if (turn.stream) { turn.stream.close(); this.log('reasoning-error', error instanceof Error ? error.message : 'Elaborazione interrotta durante la risposta.'); return }
      if (token === this.serial && !operation.signal.aborted) this.pause(error instanceof Error ? error.message : 'Elaborazione non riuscita.', true)
    }
  }

  private async speak(decision: LiveDecision): Promise<void> {
    if (!this.withinLimits()) return
    const token = ++this.serial
    const operation = new AbortController(); this.operation = operation
    this.proposal = decision
    await this.voice({ decision }, token, operation, decision.transcript.trim().length > 0, false, decision.speechLanguage)
  }

  private async voice(content: { decision: LiveDecision } | { stream: LiveSegmentQueue }, token: number, operation: AbortController, answersSpeech: boolean, manual = false, turnLanguage?: LiveProfile['language']): Promise<void> {
    const session = this.session
    const responseId = `response-${session}-${token}`
    const decisionTiming = this.decisionTiming
    const text = (): string => 'decision' in content ? content.decision.text : content.stream.text
    if ('stream' in content) this.stream = content.stream
    this.snapshot.nextText = text()
    this.phase('preparing-voice', 'Preparo la tua voce…')
    const preparingAt = this.dependencies.now()
    this.log('voice-preparing', 'Avvio generazione della voce.', { responseId })
    const onStarted = (): boolean => {
      if (token !== this.serial || operation.signal.aborted || !this.active) return false
      if (!manual && !this.floorTaken && this.audioMs - this.lastVoiceMs < this.options.silenceMs) {
        // A single packet can veto playback before capture confirms a new speech version.
        if (answersSpeech && this.voiceVersion > 0 && !this.playbackRequeued) {
          this.analyzedVersion = this.voiceVersion - 1
          this.playbackRequeued = true
        }
        this.cancel()
        this.phase('listening', 'Attendo la fine del parlato · domanda conservata.')
        return false
      }
      this.playing = this.addHistory('neb', text(), manual)
      this.snapshot.turns++
      const playbackAt = this.dependencies.now()
      this.log('voice-start', 'Primo audio in riproduzione.', { durationMs: Math.round(playbackAt - preparingAt), responseId })
      if (answersSpeech && this.voiceVersion > 0 && this.lastSpeechAt !== null) {
        this.log('turn-response', 'Fine del parlato rilevato → primo audio in riproduzione.', { durationMs: Math.round(playbackAt - this.lastSpeechAt), responseId, turnNumber: this.snapshot.turns, breakdown: decisionTiming ? responseBreakdown(this.lastSpeechAt, decisionTiming.startedAt, decisionTiming.completedAt, preparingAt, playbackAt) : null })
      }
      this.resetAudio()
      this.phase('speaking', manual ? 'NEB pronuncia la tua battuta.' : 'NEB parla · ascolto eventuali interruzioni.')
      return true
    }
    const timing: LiveTimingRecorder = (kind, durationMs, metadata) => {
      if (session === this.session && token === this.serial && !operation.signal.aborted) this.recordTiming(kind, durationMs, metadata, responseId)
    }
    try {
      if ('decision' in content) await this.dependencies.speak(content.decision.text, operation.signal, onStarted, timing, turnLanguage)
      else await this.dependencies.speakSegments!(content.stream, operation.signal, onStarted, timing, turnLanguage)
      if (token !== this.serial || operation.signal.aborted) return
      this.updatePlaying(text()); this.markEnded()
      this.playing = null; this.stream = null; this.operation = null; this.proposal = null; this.snapshot.nextText = ''; this.floorTaken = false
      if (this.audioMs - this.lastVoiceMs > 300) this.resetAudio()
      this.phase('listening', 'Ascolto l’interlocutore.')
      this.withinLimits()
    } catch (error) {
      if (token !== this.serial || operation.signal.aborted) return
      const message = error instanceof Error ? error.message : 'Generazione della voce non riuscita.'
      if ('decision' in content) this.recoverVoice(content.decision, message)
      else this.recoverStreamedVoice(message)
    }
  }

  /** A streamed reply cannot be retried from its first words, so a failure before audio keeps the question instead. */
  private recoverStreamedVoice(message: string): void {
    if (this.playing) { this.recoverVoice(null, message); return }
    this.cancel(); this.log('voice-error', message)
    this.pause(message, true)
  }

  private markEnded(): void {
    const playing = this.playing, endMs = Math.max(0, this.dependencies.now() - this.snapshot.startedAt)
    if (playing) this.snapshot.history = this.snapshot.history.map((item) => item.id === playing.id ? { ...item, endMs } : item)
  }
  private updatePlaying(text: string): void {
    const playing = this.playing
    if (!playing || !text) return
    this.snapshot.history = this.snapshot.history.map((item) => item.id === playing.id ? { ...item, text } : item)
    this.playing = { ...playing, text }
    this.snapshot.nextText = text
  }

  private insertTranscriptBeforePlaying(text: string, cut = false): void {
    const item: LiveUtterance = { id: `live-${this.session}-${this.serial}-q${this.snapshot.history.length}`, atMs: Math.max(0, this.dependencies.now() - this.snapshot.startedAt), role: 'interlocutor', text, ...(cut ? { partial: true } : {}) }
    const index = this.playing ? this.snapshot.history.findIndex((entry) => entry.id === this.playing?.id) : -1
    const history = [...this.snapshot.history]
    history.splice(index < 0 ? history.length : index, 0, item)
    this.snapshot.history = history.slice(-200)
  }

  private recoverReason(message: string): void {
    this.cancel(); this.log('reasoning-error', message)
    if (!this.bytes || !this.voiceVersion) { this.pause(message, true); return }
    this.waitingAt = this.waitRechecked ? null : this.dependencies.now()
    this.phase('listening', this.waitingAt !== null ? 'Qwen non è disponibile · domanda conservata, riprovo dopo il silenzio.' : 'Qwen non è disponibile · domanda conservata. Premi Rispondi ora o continua a parlare.')
  }

  /** cut: the user answered while the other side was mid-sentence, so their turn is partial. */
  private showTranscript(text: string, cut = false): void {
    const existing = this.snapshot.history.find((item) => item.id === this.remoteTurnId)
    if (existing) this.snapshot.history = this.snapshot.history.map((item) => item.id === existing.id ? { ...item, text, ...(cut ? { partial: true } : {}) } : item)
    else {
      this.remoteTurnId = this.addHistory('interlocutor', text).id
      if (cut) this.snapshot.history = this.snapshot.history.map((item) => item.id === this.remoteTurnId ? { ...item, partial: true } : item)
    }
  }

  private recoverVoice(decision: LiveDecision | null, message: string): void {
    const started = this.playing !== null, manual = this.floorTaken
    this.cancel()
    this.log('voice-error', message)
    if (started) {
      // Already heard speech must never restart from the beginning.
      this.phase('listening', 'Voce interrotta · risposta segnata come parziale, ascolto la prossima domanda.')
      this.withinLimits()
    } else if (decision && !manual && this.voiceRetries < 1 && !/invalid|not available|unavailable|configura|non disponibile|uscita|device|rejected|select a voice/i.test(message)) {
      this.voiceRetries++
      this.proposal = decision; this.proposalAt = this.dependencies.now() + 1500
      this.snapshot.nextText = decision.text
      this.phase('ready', 'La voce non è arrivata · riprovo una volta senza rielaborare la domanda.')
    } else this.pause(message, true)
  }

  private addHistory(role: LiveHistoryItem['role'], text: string, manual = false): LiveUtterance {
    const item: LiveUtterance = { id: `live-${this.session}-${this.serial}-${this.snapshot.history.length}`, atMs: Math.max(0, this.dependencies.now() - this.snapshot.startedAt), role, text, ...(manual ? { manual: true } : {}) }
    this.snapshot.history = [...this.snapshot.history, item].slice(-200)
    return item
  }
  private cancel(): void {
    delete this.snapshot.composing
    this.serial++; this.operation?.abort(); this.operation = null
    this.stream?.close(); this.stream = null
    if (this.playing) { this.markEnded(); this.snapshot.history = this.snapshot.history.map((item) => item.id === this.playing?.id ? { ...item, partial: true } : item); this.log('partial', 'Intervento NEB interrotto; testo pronunciato solo in parte.'); this.playing = null }
    this.proposal = null; this.snapshot.nextText = ''; this.floorTaken = false
  }
  private resetAudio(): void { this.chunks = []; this.chunkedBytes = 0; this.voicedSinceChunk = 0; this.remoteTurnId = null; this.frames = []; this.bytes = 0; this.preRoll = []; this.audioMs = 0; this.voiceFrames = 0; this.lastVoiceMs = -Infinity; this.lastSpeechAt = null; this.voiceVersion = 0; this.analyzedVersion = 0; this.trailingFrames = 0; this.waitingAt = null; this.waitRechecked = false; this.retryableAudio = false; this.playbackRequeued = false }
  private phase(phase: LivePhase, message: string): void {
    if (phase === 'paused' || phase === 'stopped' || phase === 'completed') this.snapshot.stoppedAt ??= this.dependencies.now()
    else if (phase !== 'idle') this.snapshot.stoppedAt = null
    this.snapshot.phase = phase; this.snapshot.message = message; this.phaseAt = this.dependencies.now(); this.publish() }
  private log(kind: string, text: string, details: Partial<LiveLog> = {}): void { this.snapshot.log = [...this.snapshot.log, { atMs: Math.max(0, this.dependencies.now() - this.snapshot.startedAt), kind, text, ...details }].slice(-500) }
  private publish(): void { this.lastPublishAt = this.dependencies.now(); this.dependencies.changed({ ...this.snapshot }) }
}
