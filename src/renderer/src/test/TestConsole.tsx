import { useEffect, useRef, useState } from 'react'
import { Camera, History, LoaderCircle, Pause, Play, RefreshCw, ScanText, Settings2, Smartphone, Square, WifiOff } from 'lucide-react'
import { TEST_MODELS, type TestCommand, type TestState } from '../../../shared/nebTest'
import { Answers, Dialog, FollowUp, HistoryDialog, PageDialog, SettingsDialog } from './TestDetails'
import { PairingPanel } from './PairingPanel'
import './test.css'

export type TestConnection = (
  onState: (state: TestState) => void,
  onConnection: (message: string) => void
) => { send(command: TestCommand): Promise<void>; close(): void }

export type SendCommand = (command: TestCommand) => Promise<boolean>

const phaseLabels = { idle: 'In attesa', watching: 'Attivo', analyzing: 'Analisi', paused: 'In pausa' }

export function TestConsole({ connect, companion = false }: { connect: TestConnection; companion?: boolean }): React.JSX.Element {
  const [state, setState] = useState<TestState>()
  const [connection, setConnection] = useState('Connessione in corso…')
  const [error, setError] = useState('')
  const [pending, setPending] = useState<TestCommand['action']>()
  const [retry, setRetry] = useState(0)
  const [dialog, setDialog] = useState<'history' | 'page' | 'settings' | 'pairing'>()
  const viewport = useRef<HTMLElement>(null)
  const connected = state?.pairing?.connected
  useEffect(() => {
    if (connected) setDialog(current => current === 'pairing' ? undefined : current)
  }, [connected])
  useEffect(() => {
    if (companion) window.scrollTo(0, 0)
    else if (viewport.current) viewport.current.scrollTop = 0
  }, [state?.currentId, companion])
  const client = useRef<ReturnType<TestConnection> | null>(null)
  const sequence = useRef(0)

  useEffect(() => {
    let active = true
    try {
      client.current = connect((next) => {
        if (!active) return
        setState(next)
        setConnection('')
      }, (message) => {
        if (!active) return
        setConnection(message)
        if (message) {
          setDialog(undefined)
          setState(undefined)
          setError('')
          setPending(undefined)
          sequence.current++
        }
      })
    } catch (reason) {
      setConnection(reason instanceof Error ? reason.message : String(reason))
    }
    return () => {
      active = false
      sequence.current++
      client.current?.close()
      client.current = null
    }
  }, [connect, retry])

  const send: SendCommand = async (command) => {
    if (!client.current) return false
    const request = ++sequence.current
    setPending(command.action)
    setError('')
    try {
      await client.current.send(command)
      return request === sequence.current
    } catch (reason) {
      if (request === sequence.current) setError(reason instanceof Error ? reason.message : String(reason))
      return false
    } finally {
      if (request === sequence.current) setPending(undefined)
    }
  }

  const className = companion ? 'nt nt-mobile' : 'nt'
  if (!state) return <section className={className}>
    <div className="nt-empty">
      <WifiOff size={25} />
      <h2>{companion ? 'NEB Companion' : 'NEB Test'}</h2>
      <p role="status">{connection || 'Sincronizzazione in corso…'}</p>
      <button onClick={() => setRetry((value) => value + 1)}><RefreshCw />Riprova</button>
    </div>
  </section>

  const { phase, browser, settings, pairing, history } = state
  const running = phase === 'watching' || phase === 'analyzing'
  const analyzing = phase === 'analyzing'
  const result = history.find((item) => item.id === state.currentId)
  const close = (): void => { setDialog(undefined); setError('') }
  const warning = error || state.error
  const ready = browser && !pending && !analyzing
  const controls = <div className="nt-actions" role="group" aria-label="Comandi sessione">
    {running
      ? <button className={settings.automatic ? 'nt-primary' : ''} disabled={pending === 'pause' || pending === 'stop'} onClick={() => void send({ action: 'pause' })}><Pause />Pausa</button>
      : <button className="nt-primary" disabled={!browser || !!pending} onClick={() => void send({ action: 'start' })}><Play />{phase === 'paused' ? 'Riprendi' : 'Avvia'}</button>}
    <button className="nt-stop" disabled={phase === 'idle' || pending === 'stop'} onClick={() => void send({ action: 'stop' })}><Square />Stop</button>
    <button disabled={!ready} title="Aggiorna l’acquisizione della scheda" onClick={() => void send({ action: 'refresh' })}><RefreshCw />Aggiorna</button>
    <button className={running && !settings.automatic ? 'nt-primary' : ''} disabled={!ready} onClick={() => void send({ action: 'analyze' })}><ScanText />{result ? 'Rianalizza' : 'Analizza'}</button>
  </div>

  const hasPreview = !!(state.page?.image || state.page?.text)
  return <section className={className} ref={viewport} data-no-speech-shortcuts aria-label={companion ? 'NEB Companion' : 'NEB Test'}>
    <div className="nt-layout">
      <div className="nt-main">
        <header className="nt-line">
          <div className="nt-brand">
            <h2>{companion ? 'NEB Companion' : 'NEB Test'}</h2>
            <span className={'nt-phase nt-' + phase} role="status">{analyzing && <LoaderCircle className="nt-spinner" />}{phaseLabels[phase]}</span>
          </div>
          <div className="nt-tools">
            {pairing && !companion && <button className={connected ? 'nt-linked' : ''} onClick={() => setDialog('pairing')}><Smartphone />{connected ? 'Telefono collegato' : pairing.qr ? 'Mostra QR' : 'Collega telefono'}</button>}
            {hasPreview && <button title="Pagina acquisita" aria-label="Pagina acquisita" onClick={() => setDialog('page')}><Camera /></button>}
            <button title={`Cronologia (${history.length})`} aria-label={`Cronologia (${history.length})`} disabled={!history.length} onClick={() => setDialog('history')}><History /></button>
            <button title="Opzioni" aria-label="Opzioni" onClick={() => setDialog('settings')}><Settings2 /></button>
          </div>
        </header>
        {!browser && <p>Apri l’esercizio nel browser del PC e scegli <strong>Collega a NEB Test</strong> nell’estensione NEB.</p>}
        {browser && !result && <div className="nt-meta" dir="auto">{browser.title || browser.origin}</div>}
        {(!result || analyzing || !running || pending) && <div className="nt-status" role="status">{state.status}</div>}
        {pairing?.error && !dialog && <p role="alert" className="nt-alert">{pairing.error}</p>}
        {warning && !dialog && <p role="alert" className="nt-alert">{warning}</p>}
        {result ? <div className="nt-focus" key={result.id}>
          <Answers result={result} />
          <details className="nt-ask"><summary>Chiedi un approfondimento</summary>
            <FollowUp resultId={result.id} send={send} disabled={!!pending || analyzing} />
          </details>
        </div> : <div className="nt-empty">
          {analyzing ? <LoaderCircle size={30} className="nt-spinner" /> : <ScanText size={30} />}
          <h3>{analyzing ? 'Analisi in corso…' : !browser ? 'Collega una scheda' : phase === 'idle' ? 'Pronto per iniziare' : phase === 'paused' ? 'Sessione in pausa' : 'In attesa della risposta'}</h3>
          <p>{!browser || phase === 'idle'
            ? 'Usa NEB solo per esercitazioni autorizzate. NEB invia il contenuto della scheda al modello scelto tramite OpenRouter.'
            : history.length ? 'Le risposte precedenti sono nella cronologia.'
            : !settings.automatic && !analyzing ? 'Seleziona Analizza per inviare la pagina al modello.' : 'La risposta apparirà qui.'}</p>
        </div>}
      </div>
    </div>
    <footer className="nt-dock">
      <div className="nt-line nt-meta"><span>{TEST_MODELS[settings.model]} · {settings.automatic ? 'Automatica' : 'Manuale'}</span>
        <span title="Costo stimato">{state.costUsd.toLocaleString('it-IT', { style: 'currency', currency: 'USD', maximumFractionDigits: 4 })}</span>
      </div>
      {controls}
    </footer>
    {dialog === 'pairing' && pairing && <Dialog title="NEB Companion" close={close}>
      {error && <p className="nt-alert" role="alert">{error}</p>}
      <PairingPanel info={pairing} send={send} pending={pending} />
    </Dialog>}
    {dialog === 'settings' && <SettingsDialog settings={settings} disabled={!!pending} send={send} error={error} close={close} />}
    {dialog === 'history' && <HistoryDialog history={history} disabled={!!pending || analyzing} send={send} error={error} close={close} />}
    {dialog === 'page' && <PageDialog page={state.page} close={close} />}
  </section>
}
