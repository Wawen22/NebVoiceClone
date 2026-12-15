import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Send, Trash2, X } from 'lucide-react'
import type { TestResult, TestSettings, TestState } from '../../../shared/nebTest'
import type { SendCommand } from './TestConsole'

interface DialogProps {
  close: () => void
  send: SendCommand
  disabled: boolean
  error: string
}

function Dialog({ title, children, close }: { title: string; children: ReactNode; close: () => void }): React.JSX.Element {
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
      <label>Contenuto da inviare a Gemini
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

export function Answers({ result }: { result: TestResult }): React.JSX.Element {
  return <>
    <div className="nt-line nt-meta"><span>{typeNames[result.type]}</span><time>{timestamp(result.createdAt)}</time></div>
    {result.title && <h3 dir="auto">{result.title}</h3>}
    {result.warning && <p className="nt-alert" dir="auto">{result.warning}</p>}
    {!result.answers.length && <p>Nessuna risposta disponibile. Controlla l’acquisizione della pagina.</p>}
    {result.answers.map((item, index) => <article className="nt-answer" key={index}>
      {item.question && <p className="nt-text" dir="auto">{item.question}</p>}
      <p className="nt-text nt-solution" dir="auto">{item.answer}</p>
      {result.type === 'writing' && <span className="nt-meta">{item.answer.match(/\S+/gu)?.length ?? 0} parole</span>}
      {item.explanation && <p className="nt-text" dir="auto">{item.explanation}</p>}
      {item.evidence && <details><summary>Riferimenti nel testo</summary><p className="nt-text" dir="auto">{item.evidence}</p></details>}
      {item.translation && <details><summary>Traduzione in italiano</summary><p className="nt-text" dir="auto">{item.translation}</p></details>}
    </article>)}
  </>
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
      <Answers result={item} />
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
