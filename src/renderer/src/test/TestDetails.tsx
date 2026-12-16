import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { ChevronLeft, ChevronRight, Send, Trash2, X } from 'lucide-react'
import { TEST_MODELS, type TestResult, type TestSettings, type TestState } from '../../../shared/nebTest'
import type { SendCommand } from './TestConsole'

interface DialogProps {
  close: () => void
  send: SendCommand
  disabled: boolean
  error: string
}

export function Dialog({ title, children, close }: { title: string; children: ReactNode; close: () => void }): React.JSX.Element {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return <dialog className="nt-dialog" ref={ref} aria-label={title} onCancel={close}
    onKeyDown={event => { if (event.key === 'Escape') event.stopPropagation() }}>
    <header className="nt-line"><h3>{title}</h3><button aria-label="Chiudi" onClick={close}><X /></button></header>
    <div className="nt-dialog-body">{children}</div>
  </dialog>
}

export function SettingsDialog({ settings, send, close, disabled, error }: DialogProps & { settings: TestSettings }): React.JSX.Element {
  // Keep unedited fields in sync with changes from the other screen.
  const [edits, setEdits] = useState<Partial<TestSettings>>({})
  const values = { ...settings, ...edits }
  return <Dialog title="Opzioni di analisi" close={close}>
    <form className="nt-options" onSubmit={(event) => {
      event.preventDefault()
      void send({ action: 'settings', settings: edits }).then((ok) => { if (ok) close() })
    }}>
      <label>Modalità
        <select value={values.automatic ? 'auto' : 'manual'} onChange={(event) => setEdits({ ...edits, automatic: event.target.value === 'auto' })}>
          <option value="auto">Automatica a ogni cambio pagina</option>
          <option value="manual">Manuale con Analizza</option>
        </select>
      </label>
      <label>Modello OpenRouter
        <select value={values.model} onChange={(event) => setEdits({ ...edits, model: event.target.value as TestSettings['model'] })}>
          {Object.entries(TEST_MODELS).map(([id, name]) => <option value={id} key={id}>{name}</option>)}
        </select>
      </label>
      <label>Contenuto da inviare al modello
        <select value={values.capture} onChange={(event) => setEdits({ ...edits, capture: event.target.value as TestSettings['capture'] })}>
          <option value="hybrid">Testo e schermata</option>
          <option value="text">Solo testo</option>
          <option value="image">Solo schermata</option>
        </select>
      </label>
      <label>Lingua della risposta
        <select value={values.language} onChange={(event) => setEdits({ ...edits, language: event.target.value as TestSettings['language'] })}>
          <option value="auto">Automatica</option>
          <option value="it">Italiano</option>
          <option value="en">Inglese</option>
          <option value="ar">Arabo</option>
        </select>
      </label>
      <label>Livello di ragionamento
        <select value={values.reasoning} onChange={(event) => setEdits({ ...edits, reasoning: event.target.value as TestSettings['reasoning'] })}>
          <option value="low">Basso</option>
          <option value="medium">Medio</option>
          <option value="high">Alto</option>
        </select>
      </label>
      <label>Istruzioni facoltative
        <textarea rows={4} maxLength={1200} dir="auto" placeholder="Indica stile, tono o numero di parole…" value={values.instructions}
          onChange={(event) => setEdits({ ...edits, instructions: event.target.value })} />
      </label>
      {error && <p role="alert" className="nt-alert">{error}</p>}
      <button className="nt-primary" disabled={disabled || !Object.keys(edits).length}>Salva opzioni</button>
    </form>
  </Dialog>
}

export function PageDialog({ page, close }: { page: TestState['page']; close: () => void }): React.JSX.Element {
  return <Dialog title="Ultima acquisizione" close={close}>
    {page ? <>
      <strong dir="auto">{page.title}</strong>
      {page.image && <img className="nt-preview" src={page.image} alt="Schermata della scheda collegata" />}
      {page.text && <p className="nt-text" dir="auto">{page.text}</p>}
      {!page.image && !page.text && <p>La pagina acquisita è vuota.</p>}
    </> : <p>L’acquisizione non è più disponibile.</p>}
  </Dialog>
}

const typeNames = { choice: 'Scelta multipla', reading: 'Comprensione', writing: 'Scrittura', mixed: 'Esercizio misto', other: 'Esercizio' }
const timestamp = (time: number): string => new Date(time).toLocaleTimeString('it-IT')

export function Answers({ result, inHistory = false }: { result: TestResult; inHistory?: boolean }): React.JSX.Element {
  const [index, setIndex] = useState(0)
  const current = Math.min(index, result.answers.length - 1)
  const item = result.answers[current]
  const writing = result.type === 'writing'
  const match = !writing && item?.answer.trim().match(/^([A-H])[.)]\s+(.+)$/u)
  const single = match && !/\b[A-H][.)]\s/u.test(match[2]) ? match : null
  return <>
    <div className="nt-line nt-meta">
      <span dir="auto">{!inHistory && result.title ? result.title : typeNames[result.type]}</span>
      <span>{writing && item ? `${item.answer.match(/\S+/gu)?.length ?? 0} parole` : inHistory ? timestamp(result.createdAt) : typeNames[result.type]}</span>
    </div>
    {result.warning && <p className="nt-alert" dir="auto">{result.warning}</p>}
    {result.answers.length > 1 && <div className="nt-pager">
      <button title="Domanda precedente" aria-label="Domanda precedente" disabled={current === 0} onClick={() => setIndex(current - 1)}><ChevronLeft /></button>
      <select aria-label="Domanda" value={current} onChange={event => setIndex(Number(event.target.value))}>
        {result.answers.map((_, position) => <option key={position} value={position}>Domanda {position + 1} di {result.answers.length}</option>)}
      </select>
      <button title="Domanda successiva" aria-label="Domanda successiva" disabled={current === result.answers.length - 1} onClick={() => setIndex(current + 1)}><ChevronRight /></button>
    </div>}
    {!item ? <p>Nessuna risposta disponibile. Controlla l’acquisizione della pagina.</p> : <article className="nt-answer" key={current}>
      {item.question && <h3 className="nt-text" dir="auto">{item.question}</h3>}
      <div className={writing || item.answer.length > 300 ? 'nt-essay' : 'nt-solution'} aria-live="polite">
        {single && <span className="nt-letter">{single[1]}</span>}
        <p className="nt-text" dir="auto">{single ? single[2] : item.answer}</p>
      </div>
      <AnswerDetails sections={[["Spiegazione", item.explanation], ["Fonte", item.evidence], ["Traduzione", item.translation]]} />
    </article>}
  </>
}

function AnswerDetails({ sections }: { sections: [string, string][] }) {
  const [active, setActive] = useState('')
  const prefix = useId()
  const available = sections.filter(([, text]) => text.trim())
  if (!available.length) return null
  return <div>
    <div className="nt-details" role="group" aria-label="Dettagli della risposta">
      {available.map(([label]) => <button key={label} aria-expanded={active === label} aria-controls={prefix + label}
        onClick={() => setActive(active === label ? '' : label)}>{label}</button>)}
    </div>
    {available.map(([label, text]) => <p className="nt-text nt-detail" id={prefix + label} key={label} hidden={active !== label} dir="auto">{text}</p>)}
  </div>
}

export function FollowUp({ resultId, send, disabled, onSuccess }: Pick<DialogProps, 'send' | 'disabled'> & {
  resultId: string; onSuccess?: () => void
}): React.JSX.Element {
  const [text, setText] = useState('')
  return <form className="nt-follow" onSubmit={(event) => {
    event.preventDefault()
    if (!text.trim() || disabled) return
    void send({ action: 'followup', resultId, text: text.trim() }).then((ok) => {
      if (ok) { setText(''); onSuccess?.() }
    })
  }}>
    <textarea aria-label="Domanda sulla risposta" dir="auto" placeholder="Chiedi un approfondimento…" rows={2} maxLength={1200}
      value={text} onChange={(event) => setText(event.target.value)} />
    <button aria-label="Invia domanda" disabled={disabled || !text.trim()}><Send /></button>
  </form>
}

export function HistoryDialog({ history, send, close, disabled, error }: DialogProps & { history: TestResult[] }): React.JSX.Element {
  const [confirm, setConfirm] = useState(false)
  return <Dialog title="Cronologia della sessione" close={close}>
    {history.map((item) => <details className="nt-history" key={item.id} name="nt-history">
      <summary>{timestamp(item.createdAt)} · {item.title || typeNames[item.type]}</summary>
      <Answers result={item} inHistory />
      <FollowUp resultId={item.id} disabled={disabled} send={send} onSuccess={close} />
    </details>)}
    {!history.length ? <p>Cronologia vuota.</p>
      : confirm ? <>
        <p>Eliminare tutte le risposte e la memoria della sessione?</p>
        <div className="nt-line">
          <button onClick={() => setConfirm(false)}>Annulla</button>
          <button className="nt-stop" disabled={disabled} onClick={() => void send({ action: 'clear' }).then((ok) => { if (ok) close() })}>Elimina tutto</button>
        </div>
      </> : <button disabled={disabled} onClick={() => setConfirm(true)}><Trash2 />Svuota cronologia</button>}
    {error && <p role="alert" className="nt-alert">{error}</p>}
  </Dialog>
}
