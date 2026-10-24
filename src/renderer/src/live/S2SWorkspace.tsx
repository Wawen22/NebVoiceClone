import { useEffect, useRef, useState } from 'react'
import { ArrowRight, Check, Clipboard, Download, ImagePlus, LoaderCircle, Maximize2, Pause, Play, Plus, RotateCcw, Send, Square, Trash2, Upload, X } from 'lucide-react'
import { SpeakingIndicator } from './SpeakingIndicator'
import { applyScenarioExtraction, estimatedTurns, newReviewSession, scenarioNumbersProblem, parseReviewSession, scenarioOverrides, targetMinutes, trajectoryReference, turnRange, type ReviewRequest, type ReviewResponse, type ReviewSession, type ReviewStage, type ScenarioField, type Subject } from '../../../shared/s2sReview'
import type { LiveConfig } from '../../../shared/live'
import type { LiveImageData } from '../../../shared/liveMaterials'
import type { LiveConversation } from './useLiveConversation'
import { LiveTranscript } from './LiveTranscript'
import { liveElapsedMs } from './controller'
import { bytesBase64, pcmReviewAudio } from './reviewAudio'
import './s2sReview.css'

interface Props { live: LiveConversation; config: LiveConfig | null; canStart: boolean; prerequisites: string; visible: boolean; silenceMs?: number; onConfigure(): void }
const steps: [ReviewStage, string][] = [['scenario', 'Scenario'], ['plan', 'Piano'], ['A', 'Model A'], ['B', 'Model B'], ['evidence', 'Evidenze'], ['result', 'Risultato']]
const message = (e: unknown): string => e instanceof Error ? e.message : String(e)
const clock = (ms: number): string => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`
function download(session: ReviewSession): void {
  const url = URL.createObjectURL(new Blob([JSON.stringify(session, null, 2)], { type: 'application/json' }))
  const a = document.createElement('a'); a.href = url; a.download = `neb-s2s-${session.id}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function S2SWorkspace({ live, config, canStart, prerequisites, visible, silenceMs, onConfigure }: Props): React.JSX.Element {
  const [session, setSession] = useState<ReviewSession>(newReviewSession)
  const state = useRef(session)
  const [saveEnabled, setSaveEnabled] = useState(false)
  const [loaded, setLoaded] = useState(false), [error, setError] = useState(''), [saveState, setSaveState] = useState('Caricamento…')
  const [busy, setBusy] = useState(''), [subject, setSubject] = useState<Subject | null>(null), [tab, setTab] = useState<Subject>('A')
  const [audioOpen, setAudioOpen] = useState(false), [turn, setTurn] = useState(1), [now, setNow] = useState(performance.now())
  const [replace, setReplace] = useState(false), [restarting, setRestarting] = useState<Subject | null>(null)
  const [extractionStatus, setExtractionStatus] = useState('')
  const [typed, setTyped] = useState(''), [reading, setReading] = useState(false), [closing, setClosing] = useState(false)
  const mounted = useRef(true), request = useRef<string | null>(null), subjectRef = useRef<Subject | null>(null), saveError = useRef('')
  const frames = useRef<Uint8Array[]>([]), capture = useRef({ bytes: 0, sequence: -1, captureId: '', segmentAt: 0, warning: '' })
  const currentLive = useRef(live); currentLive.current = live
  const imageInput = useRef<HTMLInputElement>(null), audioInput = useRef<HTMLInputElement>(null)
  const stage = session.stage, inConversation = stage === 'A' || stage === 'B', selected = inConversation ? stage : tab
  const run = session.runs[selected], aTurns = session.runs.A.history.filter(h => h.role === 'neb').length
  const userTurns = subject ? live.snapshot.history.filter(h => h.role === 'neb').length : run.history.filter(h => h.role === 'neb').length
  const [low, high] = turnRange(stage === 'B' ? aTurns : 0, session.targetTurns)
  const elapsed = subject && live.snapshot.startedAt ? liveElapsedMs(live.snapshot, now) : run.durationMs
  const locked = Boolean(busy || subject || live.locked)
  const stepIndex = steps.findIndex(([id]) => id === stage)

  function update(fn: (s: ReviewSession) => ReviewSession): void {
    const next = fn(state.current); next.updatedAt = new Date().toISOString()
    state.current = next; setSession(next)
  }
  function patch(p: Partial<ReviewSession>): void { if (request.current) return; update(s => ({ ...s, ...p, ...(p.report === null && s.stage === 'result' && !p.stage ? { stage: 'evidence' as const } : {}) })) }
  function patchRun(model: Subject, p: Partial<ReviewSession['runs']['A']>): void { if (request.current) return; update(s => ({ ...s, report: null, ...(s.stage === 'result' ? { stage: 'evidence' as const } : {}), runs: { ...s.runs, [model]: { ...s.runs[model], ...p } } })) }
  function editScenario(p: Partial<Pick<ReviewSession, ScenarioField>>): void {
    const previous = scenarioOverrides(state.current)
    const overrides = [...new Set([...previous, ...Object.keys(p) as ScenarioField[]])]
    const duration = 'minMinutes' in p || 'maxMinutes' in p
    // Turns follow the duration until the user types their own value.
    const merged = { ...state.current, ...p }
    const turns = duration && !previous.includes('targetTurns') && !scenarioNumbersProblem({ ...merged, targetTurns: 1 }) ? { targetTurns: estimatedTurns(merged) } : {}
    patch({ ...p, ...turns, scenarioOverrides: overrides, ...(duration ? { durationSource: 'manual' as const } : {}), plan: '', openingText: '', confirmed: false })
  }
  function flushAudio(): void {
    const model = subjectRef.current
    if (!model || !frames.current.length) return
    const audio = pcmReviewAudio(frames.current, capture.current.segmentAt)
    frames.current = []
    patchRun(model, { audio: [...state.current.runs[model].audio, audio], captureWarning: capture.current.warning })
  }
  useEffect(() => {
    if (!visible || loaded) return
    mounted.current = true
    void (async () => {
      try { const saved = await window.neb.getS2SReview(); if (mounted.current) { setSaveEnabled(true); if (saved) { state.current = saved; setSession(saved) } } }
      catch (e) { if (mounted.current) { setError(message(e)); setSaveState('Salvataggio da verificare') } }
      finally { if (mounted.current) setLoaded(true) }
    })()
  }, [visible, loaded])
  useEffect(() => () => { mounted.current = false; if (request.current) void window.neb.cancelS2SReview(request.current).catch(() => undefined) }, [])
  useEffect(() => {
    if (!loaded || !saveEnabled) return
    // Half-typed numbers are expected while editing: wait for a valid value instead of failing the save.
    if (scenarioNumbersProblem(session)) { setSaveState('Non ancora salvato: completa minuti e turni'); return }
    setSaveState('Salvataggio…')
    const timer = setTimeout(() => { void window.neb.saveS2SReview(session).then(() => { if (mounted.current && state.current.updatedAt === session.updatedAt) { setSaveState('Salvato sul dispositivo'); setError(current => current === saveError.current ? '' : current) } }).catch(e => { if (mounted.current) { setSaveState('Salvataggio non riuscito'); saveError.current = message(e); setError(saveError.current) } }) }, 800)
    return () => clearTimeout(timer)
  }, [loaded, saveEnabled, session])
  useEffect(() => { if (!subject) return; const timer = setInterval(() => setNow(performance.now()), 1000); return () => clearInterval(timer) }, [subject])
  useEffect(() => {
    if (!subject || !live.snapshot.history.length) return
    patchRun(subject, { history: structuredClone(live.snapshot.history), durationMs: liveElapsedMs(live.snapshot, performance.now()) })
  // History identity changes only when an utterance is added/updated, not on meter packets.
  }, [subject, live.snapshot.history])
  useEffect(() => window.neb.onS2SAudio(event => {
    const model = subjectRef.current, l = currentLive.current
    if (!model || event.type !== 'pcm' || !l.active || event.captureId !== l.audioStatus.captureId) return
    const c = capture.current
    if (event.pcm.length !== 3200) { c.warning = 'Pacchetti non validi nella cattura: verifica gli audio ufficiali.'; return }
    if (c.bytes >= 32000 * 60 * 20) { if (!c.warning.includes('20 minuti')) { c.warning += ' Cattura limitata a 20 minuti per modello; carica gli audio mancanti.'; patchRun(model, { captureWarning: c.warning }) } return }
    if (c.sequence !== -1 && (event.sequence !== c.sequence + 1 || c.captureId !== event.captureId)) c.warning = 'La cattura presenta discontinuità: non usare i tempi locali come Timeline.'
    c.sequence = event.sequence; c.captureId = event.captureId
    if (!frames.current.length) c.segmentAt = Math.max(0, performance.now() - l.snapshot.startedAt)
    frames.current.push(Uint8Array.from(event.pcm)); c.bytes += event.pcm.length
    if (frames.current.length >= 600) flushAudio()
  }), [])

  /** quiet: a background attempt whose failure is retried later, so it shows no error. */
  async function generate(operation: ReviewRequest['operation'], quiet = false): Promise<ReviewResponse | null> {
    if (request.current || subjectRef.current || live.isLocked()) return null
    if (operation === 'extract') setExtractionStatus('')
    const id = crypto.randomUUID(); request.current = id; setBusy(operation === 'extract' ? 'Lettura screenshot e compilazione campi…' : operation === 'plan' ? 'Preparazione del piano…' : operation === 'outline' ? 'Preparo la traccia per Model B…' : 'Analisi di A e B secondo il playbook… può richiedere alcuni minuti'); if (!quiet) setError('')
    try {
      const input = parseReviewSession(state.current)
      await window.neb.saveS2SReview(input)
      if (request.current !== id) return null
      const result = await window.neb.runS2SReview({ requestId: id, operation, session: input })
      if (request.current !== id || !mounted.current || state.current.id !== input.id) return null
      update(s => ({ ...(result.extraction ? applyScenarioExtraction(s, result.extraction) : s), model: result.model, costUsd: s.costUsd === null || result.costUsd === null ? null : s.costUsd + result.costUsd,
        ...(result.outline ? { runs: { ...s.runs, A: { ...s.runs.A, outline: result.outline } } } : {}),
        ...(result.plan ? { plan: result.plan, openingText: result.openingText ?? '', openingTextB: result.openingTextB ?? '', minMinutes: result.minMinutes ?? s.minMinutes, maxMinutes: result.maxMinutes ?? s.maxMinutes, confirmed: false, stage: 'plan' as const } : {}), ...(result.report ? { report: result.report, stage: 'result' as const } : {}) }))
      if (result.extraction) setExtractionStatus('Screenshot analizzato. Controlla i campi compilati prima di preparare il piano.')
      return result
    } catch (e) {
      if (request.current === id && mounted.current && !quiet) setError(operation === 'outline' ? `Traccia per Model B non pronta (${message(e)}): B userà come riferimento le battute dette con A.` : message(e))
      return null
    }
    finally { if (request.current === id) { request.current = null; if (mounted.current) setBusy('') } }
  }
  function copyRationale(): void { void navigator.clipboard.writeText(state.current.report?.rationale ?? '').catch(e => setError(`Copia non riuscita: ${message(e)}`)) }
  function sayNow(): void { if (typed.trim() && live.sayNow(typed)) setTyped('') }
  function cancel(): void { const id = request.current; request.current = null; setBusy(''); if (id) void window.neb.cancelS2SReview(id).catch(e => setError(message(e))) }
  async function start(model: Subject): Promise<void> {
    const before = state.current
    if (!config || !canStart || subjectRef.current || request.current || !before.confirmed || model === 'B' && !before.runs.A.finished) return
    // B is steered by A's intents rather than A's sentences: prepared when A ended, or now if that failed.
    if (model === 'B' && !before.runs.A.outline) await generate('outline')
    const s = state.current
    if (subjectRef.current || request.current || s.id !== before.id) return
    setError(''); live.newConversation(); frames.current = []; capture.current = { bytes: 0, sequence: -1, captureId: '', segmentAt: 0, warning: '' }
    patchRun(model, { history: [], audio: s.runs[model].audio.filter(a => a.source === 'upload'), durationMs: 0, captureWarning: '', finished: false, outline: undefined })
    subjectRef.current = model; setSubject(model); setTab(model)
    const target = model === 'B' && aTurns ? aTurns : s.targetTurns
    const id = 's2s-guided'
    const guided: LiveConfig = { ...config, background: 'Utente dello scenario S2S confermato. Il materiale e la situazione descritti nel piano sono il contesto autorizzato. Non usare biografia o CV.',
      profiles: [{ id, name: `S2S · Model ${model}`, language: 'it', tone: 'conversational', context: s.plan }], selectedProfileId: id,
      limits: { ...(config.limits ?? { maxCostUsd: 1 }), durationMinutes: Math.ceil(s.maxMinutes), maxTurns: Math.min(100, target + 3) },
      s2s: { plan: s.plan, openingText: model === 'B' && s.openingTextB?.trim() ? s.openingTextB : s.openingText, subject: model, targetMinutes: targetMinutes(s), maxMinutes: s.maxMinutes, targetTurns: target, ...(model === 'B' && s.runs.A.history.length ? { reference: trajectoryReference(s.runs.A.history, s.runs.A.outline) } : {}) } }
    // S2S models yield when the user talks over them, so NEB keeps its turn through a brief overlap.
    await live.start(guided, true, undefined, { maxDurationMs: s.maxMinutes * 60000, interruptMs: 2000, ...(silenceMs ? { silenceMs } : {}) })
    if (!live.isLocked()) { subjectRef.current = null; setSubject(null) }
  }
  /** Waits for the model's current reply and transcribes it first; a second click ends at once. */
  async function finish(now = false): Promise<void> {
    const model = subjectRef.current
    if (!model) return
    if (!now && live.active) {
      setClosing(true)
      try { await live.finishAfterReply() } finally { setClosing(false) }
      if (subjectRef.current !== model) return
    }
    live.stop(); flushAudio()
    const snapshot = live.getSnapshot(), captured = state.current.runs[model]
    const hasExchange = snapshot.history.some(h => h.role === 'neb') && snapshot.history.some(h => h.role === 'interlocutor')
    patchRun(model, { history: structuredClone(snapshot.history), durationMs: liveElapsedMs(snapshot, performance.now()), finished: hasExchange,
      captureWarning: capture.current.warning || (captured.audio.length ? '' : 'Nessun audio della scheda conservato. Puoi aggiungere i file ufficiali.') })
    subjectRef.current = null; setSubject(null)
    if (!hasExchange) setError('Conversazione incompleta: servono almeno un intervento NEB e una risposta del modello. Puoi riprovare.')
    else {
      patch({ stage: model === 'A' ? 'B' : 'evidence' })
      // Give the stopped live turn a moment to release the provider before the outline request.
      if (model === 'A') setTimeout(() => { if (mounted.current) void generate('outline', true) }, 1000)
    }
  }
  async function addImage(file?: File, paste = false): Promise<void> {
    if (busy || request.current) return
    const s = state.current, isScenario = s.stage === 'scenario', model = selected
    const count = isScenario ? s.scenarioImages.length : s.runs[model].screenshots.length
    if (count >= (isScenario ? 4 : 6)) { setError('Rimuovi uno screenshot prima di aggiungerne un altro.'); return }
    setBusy('Acquisizione screenshot…'); setError(''); setExtractionStatus('')
    try {
      if (file && (!file.size || file.size > 10 * 1024 * 1024)) throw new Error('Scegli un’immagine PNG/JPEG fino a 10 MB.')
      const image = paste ? await window.neb.readLiveClipboardImage() : await window.neb.importLiveImage(new Uint8Array(await file!.arrayBuffer()), file!.name.slice(0, 160))
      if (state.current.id !== s.id) return
      if (isScenario) { patch({ scenarioImages: [...state.current.scenarioImages, image] }); await generate('extract') }
      else patchRun(model, { screenshots: [...state.current.runs[model].screenshots, image] })
    } catch (e) { setError(message(e)) }
    finally { if (!request.current) setBusy('') }
  }
  async function uploadAudio(files: FileList | null): Promise<void> {
    if (!files || busy || subject) return
    const model = tab, s = state.current
    setBusy('Caricamento degli audio…'); setError('')
    try {
      const additions = []
      for (const [i, file] of Array.from(files).entries()) {
        const format = file.name.split('.').at(-1)?.toLowerCase()
        if (!format || !['wav', 'mp3', 'm4a', 'ogg', 'flac'].includes(format) || !file.size || file.size > 20 * 1024 * 1024) throw new Error('Usa WAV, MP3, M4A, OGG o FLAC fino a 20 MB per file.')
        additions.push({ id: crypto.randomUUID(), name: file.name.slice(0, 160), format: format as 'wav', data: bytesBase64(new Uint8Array(await file.arrayBuffer())), source: 'upload' as const, turn: turn + i, startMs: null })
      }
      const next = parseReviewSession({ ...s, runs: { ...s.runs, [model]: { ...s.runs[model], audio: [...s.runs[model].audio, ...additions] } } })
      if (state.current.id === s.id) { patchRun(model, { audio: next.runs[model].audio }); setTurn(turn + additions.length) }
    } catch (e) { setError(message(e)) }
    finally { setBusy('') }
  }
  function go(next: ReviewStage): void {
    if (locked || !allowed(next)) return
    patch({ stage: next })
  }
  // Finished runs stay reachable so their conversation can be reviewed or restarted.
  function allowed(next: ReviewStage): boolean { return next === 'scenario' ? !session.confirmed : next === 'plan' ? Boolean(session.plan) && !session.confirmed : next === 'A' ? session.confirmed : next === 'B' ? session.runs.A.finished : next === 'evidence' ? session.runs.B.finished : Boolean(session.report) }
  // A step is ticked by what it completed, not by its position: reviewing A must not untick B.
  function done(id: ReviewStage, index: number): boolean { return id === 'A' || id === 'B' ? session.runs[id].finished && stage !== id : id === 'evidence' ? Boolean(session.report) : id === 'result' ? false : index < stepIndex || session.confirmed }
  function restart(model: Subject): void {
    if (locked) return
    const reset = (s: ReviewSession, m: Subject) => ({ ...s.runs[m], history: [], audio: s.runs[m].audio.filter(a => a.source === 'upload'), durationMs: 0, captureWarning: '', finished: false, outline: undefined })
    // Model B follows the trajectory NEB set with A: a new A makes the old B incomparable.
    update(s => ({ ...s, report: null, stage: model, runs: { ...s.runs, [model]: reset(s, model), ...(model === 'A' && s.runs.B.history.length ? { B: reset(s, 'B') } : {}) } }))
    setRestarting(null); setError('')
  }
  const images: LiveImageData[] = stage === 'scenario' ? session.scenarioImages : run.screenshots
  const attachControls = <div className="s2s-attachment-actions"><button className="secondary-button" disabled={Boolean(busy)} onClick={() => imageInput.current?.click()}><ImagePlus size={15} />{stage === 'scenario' ? 'Carica scenario' : 'Aggiungi screenshot'}</button><button className="secondary-button" disabled={Boolean(busy)} onClick={() => void addImage(undefined, true)}><Clipboard size={15} />Incolla screenshot</button></div>

  return <section className="s2s-workspace" hidden={!visible} aria-label="Percorso S2S guidato" onPaste={e => {
    const file = Array.from(e.clipboardData.files).find(f => /^image\/(png|jpeg)$/.test(f.type))
    if (file && stage !== 'result' && stage !== 'plan') { e.preventDefault(); e.stopPropagation(); void addImage(file) }
  }}>
    <nav className="s2s-steps" aria-label="Fasi della valutazione">{steps.map(([id, label], i) => <button type="button" key={id} aria-current={stage === id ? 'step' : undefined} disabled={locked || !allowed(id)} onClick={() => go(id)}><span>{done(id, i) ? <Check size={13} /> : i + 1}</span>{label}</button>)}</nav>
    <div className="s2s-topline"><span role="status">{saveState} · Playbook v14</span><div><button className="secondary-button" disabled={!loaded || Boolean(busy)} onClick={() => { flushAudio(); download(state.current) }}><Download size={14} />Esporta sessione</button><button className="secondary-button" disabled={locked || !loaded} onClick={() => setReplace(true)}><Plus size={14} />Nuova valutazione</button></div></div>
    {replace && <div className="s2s-replace" role="alert"><p>La nuova valutazione sostituirà quella salvata. Esporta prima per conservare audio, appunti e risultato.</p><button className="secondary-button" onClick={() => setReplace(false)}>Mantieni questa</button><button className="secondary-button" onClick={() => { const next = newReviewSession(); state.current = next; setSession(next); setSaveEnabled(true); setReplace(false); setError(''); setExtractionStatus(''); live.newConversation() }}>Crea nuova valutazione</button></div>}
    {(error || live.error && inConversation) && <p className="neb-live-error" role="alert">{error || live.error}</p>}
    {busy && <div className="s2s-busy" role="status"><LoaderCircle size={16} className="s2s-spin" />{busy}<span>{session.model}</span>{request.current && <button className="secondary-button" onClick={cancel}>Annulla</button>}</div>}
    <div className={`s2s-body ${stage === 'scenario' || stage === 'plan' ? 's2s-preparation' : ''}`}>
      <main className="s2s-main">
        {stage === 'scenario' && <div className="s2s-scroll s2s-form"><h3>Prepara la conversazione</h3><p>Carica o incolla lo screenshot: scenario, What to do, skills e minuti vengono compilati automaticamente. Puoi correggere ogni campo prima di preparare il piano.</p>
          <fieldset disabled={!loaded || Boolean(busy)}>
            {attachControls}<ImageList images={images} remove={i => patch({ scenarioImages: session.scenarioImages.filter((_, index) => index !== i) })} />
            {session.scenarioImages.length > 0 && <button className="secondary-button" disabled={Boolean(busy)} onClick={() => void generate('extract')}>Rileggi screenshot</button>}
            {extractionStatus && <p className="s2s-hint" role="status">{extractionStatus}</p>}
            {Boolean(session.scenarioExtractionWarnings?.length) && <ul className="s2s-hint">{session.scenarioExtractionWarnings!.map((warning, i) => <li key={i}>{warning}</li>)}</ul>}
            <label>Scenario e istruzioni della task<textarea aria-label="Scenario e istruzioni della task" rows={3} maxLength={20000} value={session.scenario} onChange={e => editScenario({ scenario: e.target.value })} placeholder="Titolo, lingua, tipo di scenario e istruzioni visibili…" /></label>
            <label>What to do<textarea aria-label="What to do" rows={3} maxLength={20000} value={session.whatToDo} onChange={e => editScenario({ whatToDo: e.target.value })} placeholder="Compilato dallo screenshot, oppure inserisci le istruzioni." /></label>
            <label>Skills tested<input maxLength={8000} value={session.skills} onChange={e => editScenario({ skills: e.target.value })} placeholder="Competenze da testare, se non incluse nello screenshot" /></label>
            <div className="s2s-duration"><label>Minuti minimi<input type="number" min={1} max={60} value={session.minMinutes} onChange={e => editScenario({ minMinutes: Number(e.target.value) })} /></label><label>Minuti massimi<input type="number" min={session.minMinutes} max={60} value={session.maxMinutes} onChange={e => editScenario({ maxMinutes: Number(e.target.value) })} /></label><label>Turni utente indicativi<input type="number" min={1} max={100} value={session.targetTurns} onChange={e => editScenario({ targetTurns: Number(e.target.value) })} /></label></div>
            {scenarioNumbersProblem(session) && <p className="s2s-warning" role="status">{scenarioNumbersProblem(session)}</p>}
            <p className="s2s-hint">Obiettivo: <strong>{targetMinutes(session)} minuti per modello</strong>. I turni sono un riferimento, non un minimo ufficiale. I minuti vengono estratti dallo scenario; se modifichi questi campi avranno precedenza.</p>
            <details><summary>Opzioni della UI attuale (facoltative)</summary><label>Dimensioni, etichette e severity disponibili<textarea rows={3} maxLength={12000} value={session.uiOptions} onChange={e => patch({ uiOptions: e.target.value })} placeholder="Incolla le opzioni effettivamente disponibili; altrimenti le proposte andranno verificate." /></label></details>
          </fieldset>
          <button className="primary-button" disabled={!loaded || !saveEnabled || Boolean(busy) || !session.scenario.trim() && !session.scenarioImages.length} onClick={() => void generate('plan')}>Prepara il piano<ArrowRight size={16} /></button>
        </div>}
        {stage === 'plan' && <div className="s2s-scroll s2s-form"><h3>Rivedi il conversation plan</h3><p><strong>{session.minMinutes}–{session.maxMinutes} minuti · obiettivo {targetMinutes(session)} min per modello</strong></p><p>Una direzione comune per A e B, con spazio per reagire alle risposte reali. Conferma solo dopo aver verificato materiale, lingua, durata e skills.</p><label>Piano modificabile<textarea className="s2s-plan" maxLength={7000} rows={18} disabled={Boolean(busy)} value={session.plan} onChange={e => patch({ plan: e.target.value, confirmed: false })} /></label><label>Apertura Model A<textarea aria-label="Apertura Model A" rows={3} maxLength={4000} disabled={Boolean(busy)} value={session.openingText ?? ""} onChange={e => patch({ openingText: e.target.value })} placeholder="La prima battuta pronunciata con Model A." /></label><label>Apertura Model B<textarea aria-label="Apertura Model B" rows={3} maxLength={4000} disabled={Boolean(busy)} value={session.openingTextB ?? ""} onChange={e => patch({ openingTextB: e.target.value })} placeholder="Vuota: Model B si apre con le stesse parole di Model A." /></label><p className="s2s-hint">Stessa richiesta e stessi dati, con parole diverse, così le due prove non suonano come un copione. Se la task impone un’apertura identica, copia la stessa frase.</p><div className="s2s-actions"><button className="secondary-button" disabled={Boolean(busy)} onClick={() => go('scenario')}>Modifica scenario</button><button className="secondary-button" disabled={Boolean(busy)} onClick={() => void generate('plan')}>Rigenera piano</button><button className="primary-button" disabled={Boolean(busy) || !session.plan.trim() || !session.openingText?.trim()} onClick={() => patch({ confirmed: true, stage: 'A' })}><Check size={16} />Conferma piano</button></div></div>}
        {inConversation && <><div className="s2s-live-heading"><div><h3>Conversazione con Model {stage}</h3><p>{subject ? live.snapshot.message : run.finished ? 'Conversazione conservata: puoi rileggerla, proseguire o riavviarla.' : 'Seleziona il modello corretto in S2S, poi avvia NEB. La prima battuta parte da noi.'}</p></div>{subject && <SpeakingIndicator phase={live.snapshot.phase} level={live.snapshot.level} otherLabel={`Model ${subject}`} />}<button className="secondary-button" onClick={onConfigure}>Configura audio</button></div>
          <div className="s2s-live-counters"><span>{clock(elapsed)} <small>/ ~{targetMinutes(session)} min</small></span><span>{userTurns} <small>turni utente · target {low}–{high}</small></span><span>{subject ? live.snapshot.history.filter(h => h.role === 'interlocutor').length : run.history.filter(h => h.role === 'interlocutor').length} <small>turni modello</small></span></div>
          {stage === 'B' && aTurns > 0 && <p className="s2s-hint">Model A: {aTurns} turni utente · {clock(session.runs.A.durationMs)}. B segue gli stessi obiettivi; intervallo consigliato {Math.max(1, aTurns - 3)}–{aTurns + 3} turni.</p>}
          {subject && userTurns > high && <p className="s2s-warning" role="status">Hai superato il riferimento dei turni: cerca una chiusura naturale dopo gli obiettivi essenziali.</p>}
          <LiveTranscript guided history={subject ? live.snapshot.history : run.history} opening phase={subject ? live.snapshot.phase : 'idle'} otherLabel={`Model ${stage}`} />
          {!subject && run.finished && restarting === stage && <div className="s2s-replace" role="alert"><p>Riavviando Model {stage} la sua conversazione e l’audio registrato vengono cancellati; appunti, screenshot e audio caricati restano.{stage === 'A' && session.runs.B.history.length ? ' Anche Model B verrà azzerato: segue la traccia di Model A, quindi va rifatto dopo.' : ''} Esporta prima la sessione se vuoi conservarli.</p><button className="secondary-button" onClick={() => setRestarting(null)}>Annulla</button><button className="secondary-button danger" onClick={() => restart(stage as Subject)}>Riavvia Model {stage}</button></div>}
          {subject && <form className="s2s-say-now" onSubmit={e => { e.preventDefault(); sayNow() }}>
            <textarea aria-label="Battuta di NEB da dire ora" rows={2} maxLength={4000} value={typed} onChange={e => setTyped(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); sayNow() } }} placeholder="Scrivi una battuta: NEB la dice subito, anche interrompendo il modello. Invio per dirla, Maiusc+Invio per andare a capo." />
            <button type="submit" className="secondary-button" disabled={!live.active || !typed.trim()}><Send size={15} />Di’ ora</button>
          </form>}
          <div className="s2s-live-controls">{!subject && !run.finished && <button className="primary-button" disabled={!loaded || !canStart || Boolean(busy)} onClick={() => void start(stage as Subject)}><Play size={16} />Avvia Model {stage}</button>}
            {!subject && run.finished && <>{stage === 'A' ? <button className="primary-button" disabled={Boolean(busy)} onClick={() => go('B')}><ArrowRight size={16} />{session.runs.B.finished ? 'Vai a Model B' : 'Torna a Model B'}</button> : <button className="primary-button" disabled={Boolean(busy)} onClick={() => go('evidence')}><ArrowRight size={16} />Vai alle evidenze</button>}<button className="secondary-button" disabled={Boolean(busy) || restarting === stage} onClick={() => setRestarting(stage as Subject)}><RotateCcw size={15} />Riavvia Model {stage}</button></>}
            {subject && <>{live.active && <button className="secondary-button" onClick={live.pause}><Pause size={15} />Pausa</button>}{live.snapshot.phase === 'paused' && <button className="secondary-button" disabled={Boolean(prerequisites)} onClick={() => void live.resume()}><Play size={15} />Riprendi</button>}{live.active && live.snapshot.phase !== 'speaking' && <button className="secondary-button" disabled={!live.canRespond} onClick={live.respondNow} title="NEB risponde subito a quanto detto finora, anche interrompendo il modello">Rispondi ora</button>}<button className="primary-button" disabled={live.starting} onClick={() => void finish(closing)} title={closing ? 'Chiude subito senza attendere la fine della risposta del modello' : 'Attende la fine della risposta del modello, la trascrive e chiude'}><Square size={15} />{closing ? 'Termina subito' : `Termina Model ${subject}`}</button></>}
          </div>{!subject && prerequisites && <p className="s2s-warning">{prerequisites}</p>}
          <details className="s2s-plan-reference"><summary>Piano confermato</summary><pre>{session.plan}</pre></details>
        </>}
        {stage === 'evidence' && <div className="s2s-scroll s2s-form"><h3>Completa le evidenze</h3><p>Le due conversazioni sono conservate. Aggiungi gli ultimi appunti, screenshot o gli audio ufficiali, poi avvia l’analisi.</p>
          <div className="s2s-comparison">{(['A', 'B'] as const).map(model => <div key={model}><strong>Model {model}</strong><span>{session.runs[model].history.filter(h => h.role === 'neb').length} turni utente · {clock(session.runs[model].durationMs)}</span><span>{session.runs[model].audio.filter(a => a.source === 'live').length} segmenti live · {session.runs[model].audio.filter(a => a.source === 'upload').length} audio caricati</span>{session.runs[model].captureWarning && <p className="s2s-warning">{session.runs[model].captureWarning}</p>}</div>)}</div>
          {Math.abs(aTurns - session.runs.B.history.filter(h => h.role === 'neb').length) > 3 && <p className="s2s-warning">La differenza supera 3 turni utente: l’analisi segnalerà il limite di comparabilità.</p>}
          <div className="s2s-tabs" role="group" aria-label="Evidenze per modello">{(['A', 'B'] as const).map(model => <button className="secondary-button" aria-pressed={tab === model} key={model} onClick={() => { setTab(model); setTurn(1) }}>Model {model}</button>)}</div>
          <button className="secondary-button" aria-expanded={audioOpen} onClick={() => setAudioOpen(!audioOpen)}><Upload size={15} />{audioOpen ? 'Chiudi audio per turno' : 'Aggiungi audio per turno (opzionale)'}</button>
          {audioOpen && <div className="s2s-audio-editor"><label>Primo turno del caricamento<input type="number" min={1} max={100} value={turn} onChange={e => setTurn(Number(e.target.value))} /></label><button className="secondary-button" disabled={Boolean(busy) || turn < 1 || turn > 100 || !Number.isInteger(turn)} onClick={() => audioInput.current?.click()}><Upload size={15} />Carica audio · Model {tab}</button><p className="s2s-hint">Più file ricevono turni consecutivi nell’ordine selezionato. WAV, MP3, M4A, OGG, FLAC · 20 MB/file · 90 MB/sessione. Audio inviati a OpenRouter solo quando avvii l’analisi.</p></div>}
          <AudioList session={session} subject={tab} remove={id => patchRun(tab, { audio: run.audio.filter(a => a.id !== id) })} />
          <details><summary>Trascrizione conservata · Model {tab}</summary><ol className="s2s-transcript-review">{run.history.map(h => <li key={h.id}><strong>Turno {run.history.indexOf(h) + 1} · {h.role === 'neb' ? 'Utente' : `Model ${tab}`} · {clock(h.atMs)}</strong><p>{h.text}{h.partial ? ' [Testo parziale: può contenere parole non pronunciate]' : ''}</p></li>)}</ol></details>
          <label>Opzioni della UI finale (facoltative)<textarea rows={3} maxLength={12000} disabled={Boolean(busy)} value={session.uiOptions} onChange={e => patch({ uiOptions: e.target.value, report: null })} placeholder="Incolla dimensioni, cluster e severity visibili nella task attuale." /></label><p className="s2s-policy">La cattura live contiene l’audio della scheda, non la voce NEB. AQ, CD, latenza e interruzioni restano da confermare nella Timeline ufficiale.</p>
          <button className="primary-button" disabled={Boolean(busy) || live.locked} onClick={() => void generate('analyze')}>Analizza A e B<ArrowRight size={16} /></button><p className="s2s-hint">{session.model} · L’analisi parte solo da questo pulsante. Anche senza upload userà gli audio live disponibili. I costi di richieste fallite o annullate possono non essere inclusi.</p>
        </div>}
        {stage === 'result' && session.report && <div className="s2s-scroll s2s-result"><h3>Valutazione A / B</h3><p className="s2s-hint">{session.model} · costo screenshot, piano e analisi: {session.costUsd === null ? "non completo" : `$${session.costUsd.toFixed(4)}`} · live e richieste interrotte esclusi</p>{session.report.scenarioType && <p><strong>Scenario {session.report.scenarioType}{session.report.decisiveDimension ? ` · dimensione decisiva: ${session.report.decisiveDimension}` : ''}</strong></p>}<p>{session.report.summary}</p><p className="s2s-warning">Proposte AI da verificare. Controlla le opzioni della task e le evidenze prima di selezionare i campi.</p>
          <h4>Dimensioni da selezionare</h4><div className="s2s-dimensions">{session.report.dimensions.map(d => <section key={d.name}><div><h4>{d.name}</h4><strong>{d.choice}</strong></div><p>{d.reason}</p><ul>{d.evidence.map((e, i) => <li key={i}>{e}</li>)}</ul></section>)}</div>
          <h4>Task Success</h4><p><strong>Model A · {session.report.taskSuccess.A}</strong> — {session.report.taskSuccess.reasonA}</p><p><strong>Model B · {session.report.taskSuccess.B}</strong> — {session.report.taskSuccess.reasonB}</p>
          <h4>Cluster proposti</h4>{!session.report.clusters.length && <p>Nessun cluster sufficientemente supportato.</p>}{session.report.clusters.map((c, i) => <section className="s2s-cluster" key={i}><h4>Model {c.model} · {c.label} · {c.severity}</h4><p>{c.reason}</p><ul>{c.evidence.map((e, j) => <li key={j}>{e}</li>)}</ul>{c.needsVerification && <p className="s2s-warning">Da verificare sulle evidenze ufficiali.</p>}</section>)}
          {reading && <RationaleReader text={session.report.rationale} onCopy={copyRationale} onClose={() => setReading(false)} />}
          <h4>Comparabilità</h4><p>{session.report.comparability}</p><h4>Limiti e verifiche</h4><ul>{session.report.limitations.map((l, i) => <li key={i}>{l}</li>)}</ul>
          <label>Il tuo rationale · bozza AI in inglese<textarea rows={15} value={session.report.rationale} onChange={e => patch({ report: { ...session.report!, rationale: e.target.value } })} /></label>
          <div className="s2s-actions"><button className="secondary-button" onClick={() => setReading(true)}><Maximize2 size={15} />Leggi in grande</button><button className="secondary-button" onClick={copyRationale}><Clipboard size={15} />Copia bozza</button><button className="secondary-button" onClick={() => go('evidence')}>Integra evidenze e rianalizza</button></div>
        </div>}
      </main>
      {stage !== 'scenario' && stage !== 'plan' && <aside className="s2s-notes" aria-label="Appunti sempre visibili"><h3>Appunti · Model {selected}</h3>{!inConversation && <div className="s2s-tabs" role="group" aria-label="Appunti per modello">{(['A', 'B'] as const).map(model => <button key={model} className="secondary-button" aria-pressed={tab === model} onClick={() => setTab(model)}>Model {model}</button>)}</div>}<p>Osservazioni tue, distinte dalle prove registrate. Specifica turno o parole quando puoi.</p><label>Appunti Model {selected}<textarea aria-label={`Appunti Model ${selected}`} rows={8} maxLength={40000} disabled={Boolean(busy)} value={run.notes} onChange={e => patchRun(selected, { notes: e.target.value })} placeholder="Es. turno 3: pronuncia da riascoltare; risposta utile ma troppo diretta…" /></label>{attachControls}<ImageList images={images} remove={i => patchRun(selected, { screenshots: run.screenshots.filter((_, j) => j !== i) })} /><label>Note generali A/B<textarea rows={4} maxLength={40000} disabled={Boolean(busy)} value={session.notes} onChange={e => patch({ notes: e.target.value, report: null })} placeholder="Contesto condiviso, problemi di rete, confronto…" /></label><p className="s2s-hint">Appunti e screenshot partecipano all’analisi finale. Durante la live non vengono letti al modello.</p></aside>}
    </div>
    <input ref={imageInput} type="file" className="s2s-file-input" aria-label="Screenshot S2S" accept="image/png,image/jpeg" onChange={e => { const file = e.target.files?.[0]; e.target.value = ''; if (file) void addImage(file) }} />
    <input ref={audioInput} type="file" className="s2s-file-input" aria-label="Audio per turno S2S" accept=".wav,.mp3,.m4a,.ogg,.flac" multiple onChange={e => { void uploadAudio(e.target.files); e.target.value = '' }} />
  </section>
}

const READER_SIZE_KEY = 'neb-s2s-rationale-size'
/** Large-type reading view of the rationale, for transcribing it by hand; edits stay in the main field. */
function RationaleReader({ text, onCopy, onClose }: { text: string; onCopy(): void; onClose(): void }): React.JSX.Element {
  const dialog = useRef<HTMLDialogElement>(null)
  const [size, setSize] = useState(() => { try { return Number(localStorage.getItem(READER_SIZE_KEY)) || 20 } catch { return 20 } })
  useEffect(() => { const element = dialog.current; element?.showModal(); return () => { if (element?.open) element.close() } }, [])
  useEffect(() => { try { localStorage.setItem(READER_SIZE_KEY, String(size)) } catch { /* only a reading preference */ } }, [size])
  // Paragraphs open with the playbook heading ("Utility — Model A preferred:"), shown in bold to keep the place.
  const paragraphs = text.split(/\n\s*\n/).map(p => p.trim()).filter(Boolean)
  return <dialog ref={dialog} className="s2s-reader" aria-labelledby="s2s-reader-title" onCancel={e => { e.preventDefault(); onClose() }}>
    <header><h2 id="s2s-reader-title">Rationale</h2><div className="s2s-reader-tools">
      <button className="secondary-button" aria-label="Riduci il testo" disabled={size <= 14} onClick={() => setSize(s => Math.max(14, s - 2))}>A−</button>
      <span aria-live="polite">{size} px</span>
      <button className="secondary-button" aria-label="Ingrandisci il testo" disabled={size >= 34} onClick={() => setSize(s => Math.min(34, s + 2))}>A+</button>
      <button className="secondary-button" onClick={onCopy}><Clipboard size={15} />Copia</button>
      <button className="icon-button" aria-label="Chiudi la lettura" onClick={onClose}><X size={18} /></button>
    </div></header>
    <div className="s2s-reader-text" style={{ fontSize: size }} tabIndex={0}>{paragraphs.length ? paragraphs.map((p, i) => {
      const heading = /^([^:\n]{3,120}?\s[—–-]\s[^:\n]{1,80}):\s*/.exec(p)
      return <p key={i}>{heading ? <><strong>{heading[1]}:</strong>{'\n'}{p.slice(heading[0].length)}</> : p}</p>
    }) : <p>La rationale è vuota.</p>}</div>
  </dialog>
}

function ImageList({ images, remove }: { images: LiveImageData[]; remove(i: number): void }): React.JSX.Element {
  return <div className="s2s-images">{images.map((img, i) => <figure key={`${i}-${img.name}`}><a href={img.dataUrl} target="_blank" rel="noreferrer" title="Apri screenshot"><img src={img.dataUrl} alt={img.name} /></a><figcaption>{img.name}</figcaption><button className="icon-button" aria-label={`Rimuovi screenshot ${img.name}`} onClick={() => remove(i)}><X size={14} /></button></figure>)}</div>
}
function AudioList({ session, subject, remove }: { session: ReviewSession; subject: Subject; remove(id: string): void }): React.JSX.Element {
  return <details className="s2s-audio-list"><summary>Audio disponibili · Model {subject} · {session.runs[subject].audio.length} file</summary>{session.runs[subject].audio.map(a => <div key={a.id}><span>{a.source === 'live' ? 'Live' : `Turno ${a.turn}`} · {a.name}</span><audio controls preload="none" src={`data:audio/${a.format === 'mp3' ? 'mpeg' : a.format};base64,${a.data}`} /><button className="icon-button" aria-label={`Rimuovi audio ${a.name}`} onClick={() => remove(a.id)}><Trash2 size={15} /></button></div>)}</details>
}
