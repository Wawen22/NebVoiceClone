import { useEffect, useMemo, useRef, useState } from 'react'
import { AudioLines, Check, ChevronRight, Download, FolderOpen, Headphones, Keyboard, Mic, Pause, Play, Plus, RefreshCw, Save, Settings2, Square, Trash2, X } from 'lucide-react'
import type { AppSettings } from '../../../shared/contracts'
import { DEFAULT_LIVE_LIMITS, ZARA_INTERVIEW_PROFILE, parseLiveLimits, type LiveConfig, type LiveLimits, type LiveProfile } from '../../../shared/live'
import { NEB_EXTENSION_ID, type OutlierSetup } from '../../../shared/outlier'
import type { AudioOutput } from '../audio/AudioEngine'
import type { LiveConversation } from './useLiveConversation'
import { LiveTranscript, liveTimestamp } from './LiveTranscript'
import { SpeakingIndicator } from './SpeakingIndicator'
import { LiveTimingPanel } from './LiveTimingPanel'
import { LiveMaterials } from './LiveMaterials'
import { ManualTurnDialog } from './ManualTurnDialog'
import { DEFAULT_LIVE_OPTIONS } from './controller'
import { S2SWorkspace } from './S2SWorkspace'
import { LIVE_TOGGLE_SHORTCUT_LABEL, liveToggleAction } from './liveShortcut'
import './live.css'

interface LivePageProps {
  live: LiveConversation
  settings: AppSettings
  outputs: AudioOutput[]
  onUpdate(patch: Partial<AppSettings>): void
  onRefreshOutputs(): void
  platform: string | undefined
  geminiReady: boolean
  stopAvailable: boolean
  /** Mirrors the disabled fieldset around the page, which the global shortcut would otherwise bypass. */
  shortcutBlocked: boolean
  browserSetupRequest?: number
  onOpenDiagnostics?: () => void
}

const guidedS2SEnabled = import.meta.env.VITE_NEB_GUIDED_S2S === '1'

// Preserve an unsaved draft when navigating to another section of the app.
let draftCache: { config: LiveConfig; saved: string } | null = null

const phaseLabels: Record<LiveConversation['snapshot']['phase'], string> = {
  idle: 'Pronto', listening: 'In ascolto', thinking: 'Elaborazione', ready: 'Risposta pronta',
  'preparing-voice': 'Preparazione voce', speaking: 'NEB sta parlando', paused: 'In pausa',
  stopped: 'Fermato', completed: 'Completato'
}

function errorMessage(reason: unknown): string {
  return reason instanceof Error ? reason.message : String(reason)
}

export function LivePage({ live, settings, outputs, onUpdate, onRefreshOutputs, platform, geminiReady, stopAvailable, shortcutBlocked, browserSetupRequest, onOpenDiagnostics }: LivePageProps): React.JSX.Element {
  const [config, setConfig] = useState<LiveConfig | null>(() => draftCache?.config ?? null)
  const [saved, setSaved] = useState(() => draftCache?.saved ?? '')
  const [loading, setLoading] = useState(!draftCache)
  const [loadError, setLoadError] = useState('')
  const [loadAttempt, setLoadAttempt] = useState(0)
  const [saving, setSaving] = useState(false)
  const [actionError, setActionError] = useState('')
  const [saveMessage, setSaveMessage] = useState('')
  const [opening, setOpening] = useState(false)
  const [guided, setGuided] = useState(false)
  const [configOpen, setConfigOpen] = useState(false)
  const [settingsTab, setSettingsTab] = useState<'profile' | 'audio' | 'details'>('profile')
  const [silenceMs, setSilenceMs] = useState(DEFAULT_LIVE_OPTIONS.silenceMs)
  const [takeover, setTakeover] = useState(false)
  const [setup, setSetup] = useState<OutlierSetup | null>(null)
  const [extensionId, setExtensionId] = useState('')
  const [setupBusy, setSetupBusy] = useState(false)
  const [setupError, setSetupError] = useState('')
  const [toggleShortcutAvailable, setToggleShortcutAvailable] = useState(true)
  const toggleShortcut = useRef<() => void>(() => undefined)
  const configToggle = useRef<HTMLButtonElement>(null)
  const mounted = useRef(true)
  const saveInProgress = useRef(false)
  const locked = live.locked || live.starting || saving
  const dirty = Boolean(config && JSON.stringify(config) !== saved)
  const limits = config?.limits ?? DEFAULT_LIVE_LIMITS
  const savedLimits = useMemo(() => saved ? (JSON.parse(saved) as LiveConfig).limits ?? DEFAULT_LIVE_LIMITS : DEFAULT_LIVE_LIMITS, [saved])
  const limitsDirty = JSON.stringify(limits) !== JSON.stringify(savedLimits)
  const limitsLocked = live.active || live.starting || saving || loading || !config
  let limitsError = ''
  try { parseLiveLimits(limits) } catch (reason) { limitsError = errorMessage(reason) }
  const sessionLimits = live.snapshot.phase === 'idle' ? limits : live.sessionLimits
  const profile = config?.profiles.find((item) => item.id === config.selectedProfileId)
  const canAddZara = config && config.profiles.length < 30 && !config.profiles.some((item) => item.id === ZARA_INTERVIEW_PROFILE.id)
  const output = outputs.find((item) => item.deviceId === settings.outputDeviceId)
  const routed = Boolean(output && /CABLE Input/i.test(output.label))
  const voiceName = speechVoiceLabel(settings)
  const captureReady = live.audioStatus.state === 'active' && live.receiving
  const prerequisites = platform !== 'win32' ? 'Avvia NEB dall’app Windows per collegare il browser.'
    : !geminiReady ? 'Configura il provider vocale nelle Impostazioni.'
    : !stopAvailable ? 'Libera la scorciatoia Ctrl+Alt+S e riavvia NEB.'
    : !routed ? 'Seleziona CABLE Input come uscita NEB.'
    : !captureReady ? live.audioStatus.state === 'active' ? 'Attendo il flusso audio della scheda…' : live.audioStatus.message || 'Avvia l’ascolto della scheda dal popup NEB.'
    : live.unavailableReason
  const canStart = Boolean(config && profile?.name.trim() && !loading && !loadError && !prerequisites && !locked && !limitsError)
  const canResume = live.snapshot.phase === 'paused' && !prerequisites && !live.starting && !saving && !limitsDirty
  toggleShortcut.current = () => {
    const paused = live.snapshot.phase === 'paused'
    const reason = prerequisites || loadError || limitsError || (loading ? 'Caricamento dei profili…' : '')
      || (paused && limitsDirty ? 'Salva i limiti modificati.' : '') || (!paused && !profile?.name.trim() ? 'Dai un nome al profilo.' : '')
    const action = liveToggleAction({ guided, blocked: shortcutBlocked, starting: live.starting, active: live.active, paused, canStart, canResume, reason })
    if (action.kind === 'ignore') return
    if (action.kind === 'refuse') { setActionError(action.message); return }
    setActionError('')
    if (action.kind === 'start') void start()
    else if (action.kind === 'pause') live.pause()
    else { setTakeover(false); live.resume() }
  }

  useEffect(() => window.neb.onLiveToggleRequested(() => toggleShortcut.current()), [])

  useEffect(() => {
    let current = true
    void window.neb.isLiveShortcutAvailable().then((available) => { if (current) setToggleShortcutAvailable(available) }).catch(() => undefined)
    return () => { current = false }
  }, [])

  useEffect(() => {
    if (browserSetupRequest) { setConfigOpen(true); setSettingsTab('audio') }
  }, [browserSetupRequest])

  useEffect(() => {
    mounted.current = true
    return () => { mounted.current = false }
  }, [])

  useEffect(() => {
    if (draftCache && loadAttempt === 0) return
    let current = true
    setLoading(true)
    setLoadError('')
    void window.neb.getLiveConfig().then((next) => {
      if (!current) return
      const serialized = JSON.stringify(next)
      draftCache = { config: next, saved: serialized }
      setConfig(next)
      setSaved(serialized)
    }).catch((reason: unknown) => {
      if (current) setLoadError(`Impossibile caricare i profili: ${errorMessage(reason)}`)
    }).finally(() => { if (current) setLoading(false) })
    return () => { current = false }
  }, [loadAttempt])

  useEffect(() => {
    if (config) draftCache = { config, saved }
  }, [config, saved])

  useEffect(() => {
    let current = true
    void window.neb.getOutlierSetup().then((next) => {
      if (current) { setSetup(next); setExtensionId(NEB_EXTENSION_ID) }
    }).catch((reason: unknown) => { if (current) setSetupError(errorMessage(reason)) })
    return () => { current = false }
  }, [])

  useEffect(() => {
    if (live.snapshot.phase !== 'paused') setTakeover(false)
  }, [live.snapshot.phase])

  function edit(next: LiveConfig): void {
    if (locked || live.isLocked()) return
    setConfig(next)
    setSaveMessage('')
    setActionError('')
  }

  function editProfile(patch: Partial<LiveProfile>): void {
    if (config && profile) edit({ ...config, profiles: config.profiles.map((item) => item.id === profile.id ? { ...item, ...patch } : item) })
  }

  function selectProfile(id: string): void {
    if (!config) return
    const profiles = id === ZARA_INTERVIEW_PROFILE.id && canAddZara
      ? [...config.profiles, { ...ZARA_INTERVIEW_PROFILE }]
      : config.profiles
    edit({ ...config, selectedProfileId: id, profiles })
  }

  function addProfile(): void {
    if (!config || config.profiles.length >= 30) return
    const next: LiveProfile = { id: crypto.randomUUID(), name: `Nuovo profilo ${config.profiles.length + 1}`, context: '', language: 'auto', tone: 'conversational' }
    edit({ ...config, selectedProfileId: next.id, profiles: [...config.profiles, next] })
  }

  function removeProfile(): void {
    if (!config || !profile || config.profiles.length <= 1) return
    const profiles = config.profiles.filter((item) => item.id !== profile.id)
    edit({ ...config, profiles, selectedProfileId: profiles[0].id })
  }

  function editLimits(patch: Partial<LiveLimits>): void {
    if (!config || limitsLocked) return
    setConfig({ ...config, limits: { ...limits, ...patch } })
    setSaveMessage(''); setActionError('')
  }

  async function saveConfig(startingSave = false, limitsSave = false): Promise<LiveConfig | null> {
    if (!config || loading || loadError || limitsError || live.isLocked() && !startingSave && !(limitsSave && live.snapshot.phase === 'paused') || saveInProgress.current) return null
    saveInProgress.current = true
    setSaving(true)
    setActionError('')
    setSaveMessage('')
    try {
      const next = await window.neb.saveLiveConfig(config)
      if (limitsSave) live.applyLimits(next.limits ?? DEFAULT_LIVE_LIMITS)
      const serialized = JSON.stringify(next)
      draftCache = { config: next, saved: serialized }
      if (mounted.current) { setConfig(next); setSaved(serialized); setSaveMessage(limitsSave ? 'Limiti salvati. Puoi avviare o riprendere la conversazione.' : 'Profili salvati sul dispositivo.') }
      return next
    } catch (reason) {
      if (mounted.current) setActionError(`Salvataggio non riuscito: ${errorMessage(reason)}`)
      return null
    } finally {
      saveInProgress.current = false
      if (mounted.current) setSaving(false)
    }
  }

  async function start(): Promise<void> {
    if (!canStart || !config || live.isLocked()) return
    setActionError('')
    try { await live.start(config, opening, dirty ? () => saveConfig(true) : undefined, { silenceMs }) }
    catch (reason) { if (mounted.current) setActionError(errorMessage(reason)) }
  }

  async function setupAction(action: () => Promise<void>): Promise<void> {
    if (setupBusy || locked) return
    setSetupBusy(true)
    setSetupError('')
    try { await action() }
    catch (reason) { if (mounted.current) setSetupError(errorMessage(reason)) }
    finally { if (mounted.current) setSetupBusy(false) }
  }

  function newConversation(): void {
    live.newConversation()
    setTakeover(false)
    setActionError('')
  }
  function showAudio(): void { setConfigOpen(true); setSettingsTab('audio') }
  function closeConfig(): void { setConfigOpen(false); configToggle.current?.focus() }

  return <section className={`neb-live ${guided ? 'neb-live-guided' : ''}`} data-no-speech-shortcuts onPaste={(event) => {
    const file = [...event.clipboardData.files].find((item) => ['image/png', 'image/jpeg'].includes(item.type))
    if (!file || guided) return
    event.preventDefault(); setActionError('')
    void live.importImage(file).catch((reason: unknown) => { if (mounted.current) setActionError(errorMessage(reason)) })
  }}>
    {live.snapshot.composing && <ManualTurnDialog live={live} language={profile?.language ?? 'auto'} />}
    <header className="neb-live-heading">
      <div className="neb-live-title"><h2>{guided ? 'S2S guidato' : 'Conversazione'}</h2></div>
      {guidedS2SEnabled && <div className="s2s-mode-switch" role="group" aria-label="Modalità conversazione"><button aria-pressed={!guided} disabled={live.locked} onClick={() => setGuided(false)}>Libera</button><button aria-pressed={guided} disabled={live.locked} onClick={() => setGuided(true)}>S2S guidato</button></div>}
      <div className="neb-live-heading-actions">
        {onOpenDiagnostics && <button type="button" className="secondary-button neb-live-diagnostics" onClick={onOpenDiagnostics}>Verifica sessione</button>}
        <span className={`neb-live-state neb-live-state-${live.snapshot.phase}`}><span className="status-dot" />{phaseLabels[live.snapshot.phase]}</span>
        {!guided && <button type="button" className="secondary-button neb-live-new" onClick={newConversation} title="Ferma il turno e pulisci la sessione; profilo, voce e collegamento restano disponibili"><Plus size={16} />Nuova conversazione</button>}
        <button ref={configToggle} type="button" className={`secondary-button neb-live-config-toggle ${configOpen ? 'active' : ''}`} aria-expanded={configOpen} aria-controls="neb-live-configuration" onClick={() => setConfigOpen((value) => !value)}><Settings2 size={16} />Configura{dirty && <span className="neb-live-unsaved-dot" title="Modifiche da salvare" />}</button>
      </div>
    </header>

    <div className={`neb-live-workspace ${configOpen ? 'with-config' : ''} ${guided ? 's2s-guided-layout' : ''}`}>
      {guidedS2SEnabled && <S2SWorkspace live={live} config={config} canStart={canStart} prerequisites={prerequisites} visible={guided} silenceMs={silenceMs} onConfigure={showAudio} />}
      <section className="neb-live-session" aria-label="Conversazione live" hidden={guided}>
        <div className="neb-live-toolbar">
          <label className="neb-live-profile-select" htmlFor="neb-live-profile"><span>Profilo</span><select id="neb-live-profile" value={profile?.id ?? ''} disabled={locked || loading || !config} onChange={(event) => selectProfile(event.target.value)}>
            {config?.profiles.map((item) => <option key={item.id} value={item.id}>{item.name || 'Profilo senza nome'}</option>)}
            {canAddZara && <option value={ZARA_INTERVIEW_PROFILE.id}>{ZARA_INTERVIEW_PROFILE.name}</option>}
          </select></label>
          <button type="button" className={`neb-live-connection ${captureReady ? 'ready' : ''}`} onClick={showAudio} title={live.audioStatus.target?.url || 'Collega e ascolta la scheda dal popup del browser'}>
            <span className={`status-dot ${captureReady ? 'green' : 'amber'}`} /><span>{captureReady ? live.audioStatus.target?.title || 'Browser in ascolto' : 'Collega il browser'}</span><ChevronRight size={14} />
          </button>
          <button type="button" className="neb-live-voice-chip" onClick={showAudio} title={`Voce: ${voiceName}. Uscita: ${output?.label || 'Da configurare'}`}><Headphones size={14} /><span>{geminiReady && routed ? 'Voce pronta' : 'Configura la voce'}</span></button>
        </div>
        <LiveMaterials live={live} />
        <LiveTimingPanel log={live.snapshot.log} />
        {loading && <p className="neb-live-inline-note" role="status">Caricamento dei profili…</p>}
        {loadError && <div className="neb-live-error" role="alert"><p>{loadError}</p><button type="button" className="secondary-button" onClick={() => setLoadAttempt((value) => value + 1)}>Riprova caricamento</button></div>}
        {(actionError || live.error) && <p className="neb-live-error" role="alert">{actionError || live.error}</p>}
        {takeover && live.snapshot.phase === 'paused' && <p className="neb-live-takeover" role="status">Hai il controllo. Usa il tuo microfono sul sito; NEB resta in pausa finché premi Riprendi ascolto.</p>}
        {live.snapshot.phase !== 'idle' && <div className="neb-live-speaking"><SpeakingIndicator phase={live.snapshot.phase} level={live.snapshot.level} otherLabel="Interlocutore" /></div>}
        <LiveTranscript history={live.snapshot.history} opening={opening} phase={live.snapshot.phase} />
        <footer className="neb-live-session-footer">
          <div className="neb-live-status-row">
            <div className="neb-live-status-message"><AudioLines size={16} /><span className="neb-live-session-status" aria-live="polite">{prerequisites && (!live.locked || live.snapshot.phase === 'paused') ? prerequisites : live.snapshot.message}</span></div>
            <div className="neb-live-meter" role="meter" aria-label="Livello audio della scheda" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(Math.min(1, Math.max(0, live.snapshot.level)) * 100)}><span style={{ width: `${Math.min(100, Math.max(0, live.snapshot.level * 100))}%` }} /></div>
          </div>
          <div className="neb-live-controls">
            {!live.active && live.snapshot.phase !== 'paused' && <button type="button" className="primary-button neb-live-start" disabled={!canStart} onClick={() => void start()} title={toggleShortcutAvailable ? `Avvia conversazione (${LIVE_TOGGLE_SHORTCUT_LABEL})` : undefined}><Play size={16} />{live.starting ? 'Avvio…' : 'Avvia conversazione'}</button>}
            {live.active && <><button type="button" className="secondary-button" onClick={live.pause}><Pause size={15} />Pausa</button><button type="button" className="secondary-button" onClick={() => { setTakeover(true); live.pause() }}><Mic size={15} />Prendi controllo</button></>}
            {live.active && <button type="button" className="secondary-button" onClick={live.beginManual} aria-haspopup="dialog" title="Interrompi NEB e scrivi la battuta di questo turno"><Keyboard size={16} />Intervieni</button>}
            {live.active && live.snapshot.phase !== 'speaking' && <button type="button" className="secondary-button" disabled={!live.canRespond || !captureReady} onClick={live.respondNow} title="Risponde subito a domanda e allegati, anche se l’interlocutore sta ancora parlando"><Play size={15} />Rispondi ora</button>}
            {live.snapshot.phase === 'paused' && <button type="button" className="primary-button neb-live-start" disabled={!canResume} onClick={() => { setTakeover(false); live.resume() }}><Play size={15} />Riprendi ascolto</button>}
            {live.locked && <button type="button" className="secondary-button neb-live-stop" onClick={live.stop}><Square size={15} />Stop</button>}
            <div className="neb-live-session-meta"><span title="Interventi NEB in questa sessione">{live.snapshot.turns}<small> / {sessionLimits.maxTurns} turni</small></span><button type="button" onClick={() => { setConfigOpen(true); setSettingsTab('details') }} title="Costo OpenRouter osservato; Gemini escluso">${live.snapshot.costUsd.toFixed(4)}{!live.snapshot.costKnown && ' + ?'}</button></div>
            <button type="button" className="neb-live-export" disabled={!live.snapshot.log.length && !live.snapshot.history.length} onClick={live.exportLog} title="Conserva la sessione prima di iniziarne una nuova"><Download size={15} />Esporta JSON</button>
          </div>
          {!live.snapshot.costKnown && <p className="neb-live-note" role="status">Costo OpenRouter parziale: il budget considera solo gli importi ricevuti. Verifica il totale su OpenRouter.</p>}
        </footer>
      </section>

      {configOpen && <aside id="neb-live-configuration" className="neb-live-config" aria-label="Configurazione della conversazione">
        <div className="neb-live-panel-heading"><h3>Configurazione</h3><button type="button" className="icon-button" aria-label="Chiudi configurazione" onClick={closeConfig}><X size={17} /></button></div>
        <div className="neb-live-panel-tabs" role="tablist" aria-label="Configurazione NEB Live">
          {([['profile', 'Profilo'], ['audio', 'Audio'], ['details', 'Dettagli']] as const).map(([id, label], index, tabs) => <button key={id} id={`neb-live-tab-${id}`} type="button" role="tab" aria-selected={settingsTab === id} aria-controls={`neb-live-panel-${id}`} tabIndex={settingsTab === id ? 0 : -1} onClick={() => setSettingsTab(id)} onKeyDown={(event) => {
            if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(event.key)) return
            event.preventDefault()
            const next = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : (index + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length
            setSettingsTab(tabs[next][0]); document.getElementById(`neb-live-tab-${tabs[next][0]}`)?.focus()
          }}>{label}{id === 'profile' && dirty && <span className="neb-live-unsaved-dot" />}</button>)}
        </div>
        <div className="neb-live-panel-body">
          <section id="neb-live-panel-profile" role="tabpanel" aria-labelledby="neb-live-tab-profile" hidden={settingsTab !== 'profile'}>
            {config && profile && !loading && !loadError && <>
              <div className="neb-live-card-heading"><h4>Personalizza il profilo</h4><div className="neb-live-profile-actions"><button type="button" className="icon-button" aria-label="Aggiungi profilo" title="Aggiungi profilo" disabled={locked || config.profiles.length >= 30} onClick={addProfile}><Plus size={16} /></button><button type="button" className="icon-button" aria-label="Elimina profilo selezionato" title="Elimina profilo selezionato" disabled={locked || config.profiles.length <= 1} onClick={removeProfile}><Trash2 size={15} /></button></div></div>
              <fieldset className="neb-live-fields" disabled={locked}>
                <label htmlFor="neb-live-name">Nome<input id="neb-live-name" value={profile.name} maxLength={120} onChange={(event) => editProfile({ name: event.target.value })} /></label>
                <label htmlFor="neb-live-context">Obiettivo della conversazione<textarea id="neb-live-context" value={profile.context} maxLength={8000} onChange={(event) => editProfile({ context: event.target.value })} placeholder="Ruolo, argomento e obiettivo." rows={4} /></label>
                <div className="neb-live-pair"><label htmlFor="neb-live-language">Lingua<select id="neb-live-language" value={profile.language} onChange={(event) => editProfile({ language: event.target.value as LiveProfile['language'] })}><option value="auto">Segui l’interlocutore</option><option value="it">Italiano</option><option value="en">English</option><option value="ar">العربية</option></select></label><label htmlFor="neb-live-tone">Tono<select id="neb-live-tone" value={profile.tone} onChange={(event) => editProfile({ tone: event.target.value as LiveProfile['tone'] })}><option value="professional">Professionale</option><option value="conversational">Conversazionale</option></select></label></div>
                <label htmlFor="neb-live-opening">Chi inizia<select id="neb-live-opening" value={opening ? 'opening' : 'listen'} onChange={(event) => setOpening(event.target.value === 'opening')}><option value="listen">Ascolta prima l’interlocutore</option><option value="opening">Genera una breve apertura</option></select></label>
                <label htmlFor="neb-live-pace">Pausa prima di rispondere<select id="neb-live-pace" value={silenceMs} onChange={(event) => setSilenceMs(Number(event.target.value))}><option value={1000}>Istantanea · 1 secondo</option><option value={1500}>Rapida · 1,5 secondi</option><option value={2500}>Naturale · 2,5 secondi</option><option value={3500}>Riflessiva · 3,5 secondi</option></select></label>
                <p className="neb-live-note">Una pausa breve riduce l’attesa, ma può anticipare una frase non ancora conclusa. I tempi di elaborazione e voce si aggiungono.</p>
                <details className="neb-live-details"><summary>Background e stile personale</summary><label htmlFor="neb-live-background">Background<textarea id="neb-live-background" value={config.background} maxLength={40000} rows={8} onChange={(event) => edit({ ...config, background: event.target.value })} /></label><label htmlFor="neb-live-persona">Modo di parlare<textarea id="neb-live-persona" value={config.persona} maxLength={20000} rows={7} onChange={(event) => edit({ ...config, persona: event.target.value })} /></label></details>
              </fieldset>
              <div className="neb-live-save-row"><button type="button" className="secondary-button" disabled={locked || !dirty || !profile.name.trim()} onClick={() => void saveConfig()}><Save size={14} />{saving ? 'Salvataggio…' : 'Salva profili'}</button>{!dirty && <small><Check size={12} />Salvato</small>}</div>
              <p className="neb-live-note">{live.locked ? 'Il profilo resta fisso durante la sessione.' : dirty ? 'Le modifiche si salvano anche all’avvio.' : 'Profili conservati su questo dispositivo.'}</p>
              {saveMessage && <p className="neb-live-note neb-live-success" role="status">{saveMessage}</p>}
            </>}
          </section>
          <section id="neb-live-panel-audio" role="tabpanel" aria-labelledby="neb-live-tab-audio" hidden={settingsTab !== 'audio'}>
            <h4>Browser e voce</h4>
            <div className={`neb-live-capture ${captureReady ? 'neb-live-capture-ready' : ''}`}><span className={`status-dot ${captureReady ? 'green' : 'amber'}`} /><div><strong>{live.audioStatus.target?.title || 'Nessuna scheda in ascolto'}</strong><p>{captureReady ? 'Audio della scheda in ricezione' : live.audioStatus.message}</p>{live.audioStatus.target && <small title={live.audioStatus.target.url}>{live.audioStatus.target.url}</small>}</div></div>
            {!captureReady && <div className="neb-live-connect-guide"><strong>Dal popup NEB nel browser</strong><ol><li>Premi <b>Collega questa scheda</b>.</li><li>Attendi la conferma e premi <b>Ascolta questa scheda</b>.</li></ol></div>}
            <fieldset className="neb-live-fields" disabled={locked}><div className="neb-live-output-picker"><label htmlFor="neb-live-output">Uscita NEB<select id="neb-live-output" value={settings.outputDeviceId} onChange={(event) => onUpdate({ outputDeviceId: event.target.value })}>{!output && <option value={settings.outputDeviceId}>{settings.outputDeviceId === 'default' ? 'Predefinito di sistema' : 'Uscita salvata non disponibile'}</option>}{outputs.map((item) => <option key={item.deviceId} value={item.deviceId}>{item.label}</option>)}</select></label><button type="button" className="icon-button" onClick={onRefreshOutputs} aria-label="Aggiorna uscite audio" title="Aggiorna uscite audio"><RefreshCw size={15} /></button></div></fieldset>
            <div className="neb-live-voice-summary"><Mic size={16} /><div><strong>{voiceName}</strong><small>{geminiReady ? settings.providerId === 'fish-openrouter' ? 'Fish disponibile' : 'Gemini disponibile' : 'Configura la voce nelle Impostazioni'}</small></div></div>
            <p className="neb-live-note">NEB → <strong>CABLE Input</strong><br />Microfono del sito → <strong>CABLE Output</strong><br />Audio del sito → le tue cuffie</p>
            <details className="neb-live-details"><summary>Configura Edge o Chrome{setup?.installed ? ' · host installato' : ''}</summary><ol><li>Apri <strong>edge://extensions</strong> o <strong>chrome://extensions</strong> e abilita la modalità sviluppatore.</li><li>Carica la cartella dell’estensione NEB: il suo ID è fisso ed è già inserito qui sotto.</li><li>Salva l’host qui sotto e collega la scheda dal popup.</li></ol>{setup?.extensionId && setup.extensionId !== NEB_EXTENSION_ID && <p className="neb-live-note">L’host usa ancora l’ID precedente: rimuovi l’estensione dal browser, caricala di nuovo e premi Salva host.</p>}<fieldset className="neb-live-fields" disabled={locked || setupBusy}><button type="button" className="secondary-button" onClick={() => void setupAction(() => window.neb.openOutlierExtensionFolder())}><FolderOpen size={14} />Apri cartella estensione</button><label htmlFor="neb-live-extension-id">ID estensione<input id="neb-live-extension-id" value={extensionId} onChange={(event) => setExtensionId(event.target.value)} maxLength={32} spellCheck={false} autoComplete="off" placeholder="32 lettere, da a a p" /></label><button type="button" className="secondary-button" disabled={platform !== 'win32' || !/^[a-p]{32}$/.test(extensionId.trim())} onClick={() => void setupAction(async () => { await window.neb.installOutlierHost(extensionId.trim()); const next = await window.neb.getOutlierSetup(); if (mounted.current) { setSetup(next); setExtensionId(next.extensionId ?? '') } })}>{setupBusy ? 'Configurazione…' : 'Salva host per Edge e Chrome'}</button></fieldset>{setup?.extensionPath && <p className="neb-live-path">{setup.extensionPath}</p>}{setupError && <p className="neb-live-error" role="alert">{setupError}</p>}</details>
          </section>
          <section id="neb-live-panel-details" role="tabpanel" aria-labelledby="neb-live-tab-details" hidden={settingsTab !== 'details'}>
            <h4>{live.snapshot.phase === 'idle' ? 'Prossima conversazione' : 'Questa sessione'}</h4>
            <dl className="neb-live-session-facts"><div><dt>Turni NEB</dt><dd>{live.snapshot.turns} / {sessionLimits.maxTurns}</dd></div><div><dt>Costo OpenRouter osservato</dt><dd>${live.snapshot.costUsd.toFixed(4)}{!live.snapshot.costKnown && ' + sconosciuto'}</dd></div><div><dt>Durata massima</dt><dd>{sessionLimits.durationMinutes} minuti</dd></div><div><dt>Limite OpenRouter</dt><dd>${sessionLimits.maxCostUsd}</dd></div></dl>
            <p className="neb-live-note">Il costo esclude Gemini. Le richieste interrotte possono essere fatturate.</p>
            <div className="neb-live-limits">
              <h4>Limiti della conversazione</h4>
              <fieldset className="neb-live-fields" disabled={limitsLocked}>
                <div className="neb-live-pair"><label htmlFor="neb-live-duration">Durata (minuti)<input id="neb-live-duration" type="number" min={1} max={180} step={1} value={limits.durationMinutes} onChange={(event) => editLimits({ durationMinutes: Number(event.target.value) })} /></label><label htmlFor="neb-live-turn-limit">Risposte NEB<input id="neb-live-turn-limit" type="number" min={1} max={500} step={1} value={limits.maxTurns} onChange={(event) => editLimits({ maxTurns: Number(event.target.value) })} /></label></div>
                <label htmlFor="neb-live-budget">Budget OpenRouter ($)<input id="neb-live-budget" type="number" min={0.1} max={20} step={0.1} value={limits.maxCostUsd} onChange={(event) => editLimits({ maxCostUsd: Number(event.target.value) })} /></label>
              </fieldset>
              {limitsError && <p className="neb-live-note" role="alert">{limitsError}</p>}
              <div className="neb-live-save-row"><button type="button" className="secondary-button" disabled={limitsLocked || !dirty || Boolean(limitsError)} onClick={() => void saveConfig(false, true)}><Save size={14} />{saving ? 'Salvataggio…' : 'Salva limiti'}</button>{!limitsDirty && <small><Check size={12} />Salvati</small>}</div>
              <p className="neb-live-note">{live.active ? 'Metti in pausa per modificare i limiti.' : live.snapshot.phase === 'paused' ? 'Salva i nuovi limiti, poi premi Riprendi ascolto. La cronologia resta.' : 'Salvati per le prossime conversazioni; le modifiche si salvano anche all’avvio.'}</p>
              <p className="neb-live-note">Una risposta di NEB conta come un turno. La durata include le pause. Per un’intervista di circa 30 minuti puoi impostare 45 minuti e 100 risposte.</p>
              {saveMessage && <p className="neb-live-note neb-live-success" role="status">{saveMessage}</p>}
            </div>
            <p className="neb-live-note">{toggleShortcutAvailable ? <><kbd>{LIVE_TOGGLE_SHORTCUT_LABEL}</kbd> avvia, mette in pausa o riprende la conversazione Libera anche con NEB in secondo piano.</> : <>{LIVE_TOGGLE_SHORTCUT_LABEL} non disponibile: è usata da un’altra applicazione. Liberala e riavvia NEB.</>}</p>
            <p className="neb-live-note"><kbd>Esc</kbd> o <kbd>Ctrl+Alt+S</kbd> fermano NEB. <strong>Stop</strong> conserva la trascrizione; <strong>Nuova conversazione</strong> la pulisce. Esporta prima se vuoi conservarla.</p>
            <details className="neb-live-details neb-live-log"><summary>Eventi e tempi{live.snapshot.log.length ? ` · ${live.snapshot.log.length}` : ''}</summary>{live.snapshot.log.length ? <ol>{live.snapshot.log.slice(-40).map((entry, index) => <li key={`${entry.atMs}-${index}`}><time>{liveTimestamp(entry.atMs)}</time><span>{entry.text}</span>{entry.qwenMs !== undefined && <small>Qwen {(entry.qwenMs / 1000).toFixed(1)} s</small>}</li>)}</ol> : <p className="neb-live-note">I tempi appariranno dopo l’avvio.</p>}</details>
            <p className="neb-live-note">Audio e contesto sono inviati a Qwen tramite OpenRouter; Gemini genera la voce. Audio e trascrizione non vengono salvati automaticamente.</p>
          </section>
        </div>
      </aside>}
    </div>
  </section>
}
import { speechVoiceLabel } from '../../../shared/speechRequest'
