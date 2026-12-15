import { useEffect, useRef, useState } from 'react'
import { Camera, History, LoaderCircle, Monitor, Pause, Play, RefreshCw, ScanText, Settings2, Square, WifiOff } from 'lucide-react'
import type { TestCommand, TestState } from '../../../shared/nebTest'
import { Answers, FollowUp, HistoryDialog, PageDialog, SettingsDialog } from './TestDetails'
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
  const [dialog, setDialog] = useState<'history' | 'page' | 'settings'>()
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
      ? <button disabled={pending === 'pause' || pending === 'stop'} onClick={() => void send({ action: 'pause' })}><Pause />Pausa</button>
      : <button className="nt-primary" disabled={!browser || !!pending} onClick={() => void send({ action: 'start' })}><Play />{phase === 'paused' ? 'Riprendi' : 'Avvia'}</button>}
    <button className="nt-stop" disabled={phase === 'idle' || pending === 'stop'} onClick={() => void send({ action: 'stop' })}><Square />Stop</button>
    <button disabled={!ready} title="Aggiorna l’acquisizione della scheda" onClick={() => void send({ action: 'refresh' })}><RefreshCw />Aggiorna</button>
    <button className={running ? 'nt-primary' : ''} disabled={!ready} onClick={() => void send({ action: 'analyze' })}><ScanText />{result ? 'Rianalizza' : 'Analizza'}</button>
  </div>

  return <section className={className} data-no-speech-shortcuts aria-label={companion ? 'NEB Companion' : 'NEB Test'}>
    <div className="nt-layout">
      <div className="nt-main">
        <header className="nt-line">
          <div>
            <h2>{companion ? 'NEB Companion' : 'Esercitazione'}</h2>
            <span className="nt-meta">{state.model === 'google/gemini-4-hydrogen' ? 'Gemini 4 Hydrogen' : state.model} · {settings.automatic ? 'Automatica' : 'Manuale'}</span>
          </div>
          <span className={'nt-phase nt-' + phase} role="status">{analyzing && <LoaderCircle className="nt-spinner" />}{phaseLabels[phase]}</span>
        </header>
        <section className="nt-source">
          {browser ? <div className="nt-tab"><Monitor /><div><strong>{browser.title || browser.origin}</strong><span>{browser.origin}</span></div></div>
            : <p>Apri l’esercizio nel browser del PC e scegli <strong>Collega a NEB Test</strong> nell’estensione NEB.</p>}
          <div className="nt-tools">
            <button disabled={!state.page} onClick={() => setDialog('page')}><Camera />Pagina</button>
            <button disabled={!history.length} onClick={() => setDialog('history')}><History />Cronologia ({history.length})</button>
            <button onClick={() => setDialog('settings')}><Settings2 />Opzioni</button>
          </div>
        </section>
        {!companion && controls}
        <div className="nt-status" role="status">{state.status}</div>
        {warning && !dialog && <p role="alert" className="nt-alert">{warning}</p>}
        {result ? <div className="nt-card" key={result.id}>
          <Answers result={result} />
          <FollowUp resultId={result.id} send={send} disabled={!!pending || analyzing} />
        </div> : <div className="nt-empty">
          {analyzing ? <LoaderCircle size={30} className="nt-spinner" /> : <ScanText size={30} />}
          <h3>{analyzing ? 'Analisi in corso…' : !browser ? 'Collega una scheda' : phase === 'idle' ? 'Pronto per iniziare' : phase === 'paused' ? 'Sessione in pausa' : 'In attesa della risposta'}</h3>
          <p>{!browser || phase === 'idle'
            ? 'Usa NEB solo per esercitazioni autorizzate. Per l’analisi NEB invia il contenuto della scheda a Gemini tramite OpenRouter.'
            : history.length ? 'Le risposte precedenti sono nella cronologia.'
            : !settings.automatic && !analyzing ? 'Seleziona Analizza per inviare la pagina a Gemini.' : 'La risposta apparirà qui.'}</p>
        </div>}
        <div className="nt-line nt-meta">
          <span>Costo stimato · {state.costUsd.toLocaleString('it-IT', { style: 'currency', currency: 'USD', maximumFractionDigits: 4 })}</span>
          {(companion || pairing?.connected) && <span>Stop mantiene il telefono collegato.</span>}
        </div>
      </div>
      {!companion && pairing && <PairingPanel info={pairing} send={send} pending={pending} />}
    </div>
    {companion && controls}
    {dialog === 'settings' && <SettingsDialog settings={settings} disabled={!!pending} send={send} error={error} close={close} />}
    {dialog === 'history' && <HistoryDialog history={history} disabled={!!pending || analyzing} send={send} error={error} close={close} />}
    {dialog === 'page' && <PageDialog page={state.page} close={close} />}
  </section>
}
