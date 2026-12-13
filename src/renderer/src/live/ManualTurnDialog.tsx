import { useEffect, useRef, useState } from 'react'
import { AudioLines, X } from 'lucide-react'
import type { LiveProfile, RewriteLanguage } from '../../../shared/live'
import type { LiveConversation } from './useLiveConversation'

interface Props {
  live: LiveConversation
  language: LiveProfile['language']
}

export function ManualTurnDialog({ live, language }: Props): React.JSX.Element {
  const dialog = useRef<HTMLDialogElement>(null)
  const input = useRef<HTMLTextAreaElement>(null)
  const [mode, setMode] = useState<'exact' | 'rewrite'>('exact')
  const [target, setTarget] = useState<RewriteLanguage>(language === 'auto' ? 'it' : language)
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const rewrite = mode === 'rewrite'

  useEffect(() => {
    const element = dialog.current!
    element.showModal()
    input.current?.focus()
    return () => element.close()
  }, [])

  async function submit(): Promise<void> {
    if (busy || !text.trim()) return
    setBusy(true)
    setError('')
    try {
      await live.submitManual(text, rewrite ? target : undefined)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Invio non riuscito. Riprova.')
    } finally {
      setBusy(false)
    }
  }

  return <dialog ref={dialog} className="neb-manual-dialog" aria-labelledby="neb-manual-title"
    onCancel={(event) => { event.preventDefault(); live.cancelManual() }}
    onPaste={(event) => event.stopPropagation()}
    onKeyDown={(event) => {
      if (event.key === 'Escape') event.stopPropagation()
      if (event.key === 'Enter' && event.ctrlKey && !event.nativeEvent.isComposing) {
        event.preventDefault()
        event.stopPropagation()
        if (!event.repeat) void submit()
      }
    }}>
    <header>
      <h3 id="neb-manual-title">Intervento manuale</h3>
      <button type="button" className="icon-button" aria-label="Chiudi intervento" onClick={live.cancelManual}><X size={17} /></button>
    </header>
    <p>NEB ascolta e attende il tuo intervento.</p>
    <div className="neb-manual-options">
      <div role="group" aria-label="Modalità di intervento">
        <button type="button" aria-pressed={!rewrite} disabled={busy} onClick={() => setMode('exact')}>Testo esatto</button>
        <button type="button" aria-pressed={rewrite} disabled={busy} onClick={() => setMode('rewrite')}>Rielabora</button>
      </div>
      {rewrite && <select aria-label="Lingua di questo turno" value={target} disabled={busy}
        onChange={(event) => setTarget(event.target.value as RewriteLanguage)}>
        <option value="it">Italiano</option><option value="en">English</option><option value="ar">العربية</option>
      </select>}
    </div>
    <label htmlFor="neb-manual-text">{rewrite ? 'Cosa vuoi dire?' : 'Testo da pronunciare'}</label>
    <textarea id="neb-manual-text" ref={input} rows={5} dir="auto" maxLength={4000} value={text} readOnly={busy}
      onChange={(event) => { setText(event.target.value); setError('') }}
      placeholder={rewrite ? 'Es. Chiedi gentilmente di ripetere l’ultima domanda.' : 'Scrivi la frase così come vuoi che venga letta.'} />
    <div className="neb-manual-caption"><span>{rewrite ? 'NEB riformula e parla subito nella lingua scelta.' : 'NEB legge il testo nella lingua in cui è scritto.'}</span><span>{text.length} / 4000</span></div>
    {error && <p role="alert">{error}</p>}
    <footer>
      <button type="button" className="secondary-button" onClick={live.cancelManual}>Annulla</button>
      <button type="button" className="primary-button" disabled={busy || !text.trim()} onClick={() => void submit()}>
        <AudioLines size={16} />{busy ? 'Elaborazione…' : rewrite ? 'Rielabora e pronuncia' : 'Pronuncia'}<kbd>Ctrl ↵</kbd>
      </button>
    </footer>
  </dialog>
}
