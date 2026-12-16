import { createHash, randomUUID } from 'node:crypto'
import { TEST_MODELS, type TestSettings, type TestState } from '../../shared/nebTest'
import { analyzeExercise, TEST_MODEL, type ExerciseInput } from './provider'

type ReadPage = (sessionId: string, image: boolean, signal: AbortSignal) => Promise<unknown>
type Source = { page: ExerciseInput['page']; passage: string }
type Phase = Exclude<TestState['phase'], 'analyzing'>

function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Dati NEB Test non validi.')
  return value as Record<string, unknown>
}

function settings(value: unknown, current: TestSettings): TestSettings {
  const update = record(value)
  if (Object.keys(update).some(key => !Object.hasOwn(current, key))) throw new Error('Opzione sconosciuta.')
  const next = { ...current, ...update }
  if (typeof next.model !== 'string' || !Object.hasOwn(TEST_MODELS, next.model)
      || typeof next.automatic !== 'boolean' || !['it', 'en', 'ar', 'auto'].includes(next.language)
      || !['low', 'medium', 'high'].includes(next.reasoning) || !['hybrid', 'text', 'image'].includes(next.capture)
      || typeof next.instructions !== 'string' || next.instructions.length > 1200) throw new Error('Opzioni NEB Test non valide.')
  return next
}

function origin(url: unknown): string {
  if (typeof url !== 'string' || url.length > 8192 || !/^https?:\/\//i.test(url)) throw new Error('Pagina non supportata.')
  return new URL(url).origin
}

function snapshot(value: unknown, sessionId: string, expectedOrigin: string) {
  const raw = record(value)
  if (raw.sessionId !== sessionId || origin(raw.url) !== expectedOrigin || typeof raw.revision !== 'string' ||
      !raw.revision || raw.revision.length > 128 || typeof raw.text !== 'string' || raw.text.length > 32000 ||
      typeof raw.title !== 'string' || raw.title.length > 500) throw new Error('Scheda cambiata. Verifica il collegamento.')
  const image = raw.image
  if (image !== undefined && (typeof image !== 'string' || image.length > 550000 || !/^data:image\/(jpeg|png);base64,[A-Za-z0-9+/]+=*$/.test(image))) throw new Error('Immagine della scheda non valida.')
  return { text: raw.text.trim(), title: raw.title, revision: raw.revision, image, visual: raw.visual === true }
}

function fingerprint(content: string): string {
  return createHash('sha256').update(content).digest('hex')
}

function exerciseText(text: string): string {
  // Ignore countdowns without collapsing different times within questions and choices.
  return text.replace(/^(?:(?:tempo residuo|tempo rimanente|timer|time left|time remaining)\s*:?\s*)?(?:\d{1,2}:)?\d{1,2}:\d{2}$/gim, '#time')
    .replace(/\s+/g, ' ')
}

export class TestSession {
  readonly state: TestState = {
    phase: 'idle', status: 'In attesa della scheda.', history: [], costUsd: 0, model: TEST_MODEL,
    settings: { model: TEST_MODEL, automatic: true, language: 'auto', reasoning: 'medium', capture: 'hybrid', instructions: '' }
  }
  private sessionId = ''
  private mode: Phase = 'idle'
  private passage = ''
  private readonly sources = new Map<string, Source>()
  private readonly cache = new Map<string, string>()
  private pageKey = ''
  private observed = ''
  private revision = ''
  private reading?: AbortController
  private analysis?: AbortController
  private pendingKey = ''
  private retryCount = 0

  constructor(private read: ReadPage, private changed: () => void, private solve = analyzeExercise) {}

  associate(message: Record<string, unknown>): void {
    if (typeof message.sessionId !== 'string' || !message.sessionId || message.sessionId.length > 100 ||
        typeof message.title !== 'string' || message.title.length > 500 || !Number.isSafeInteger(message.tabId)) throw new Error('Scheda NEB Test non valida.')
    const browser = { title: message.title, origin: origin(message.url) }
    this.reset()
    this.sessionId = message.sessionId
    this.state.browser = browser
    this.update('Scheda collegata. Premi Avvia per seguire le domande.')
  }

  disconnect(id = this.sessionId): void {
    if (id !== this.sessionId || !id) return
    this.cancel('idle')
    this.sessionId = ''
    delete this.state.browser
    delete this.state.page
    delete this.state.currentId
    this.update('Scheda scollegata. Ricollegala dal popup NEB.')
  }

  private cancel(mode: Phase): void {
    this.mode = mode
    this.reading?.abort()
    this.reading = undefined
    this.analysis?.abort()
    this.analysis = undefined
    this.pendingKey = ''
    this.retryCount = 0
  }

  private reset(): void {
    this.cancel('idle')
    this.passage = this.pageKey = this.observed = this.revision = ''
    this.sources.clear()
    this.cache.clear()
    this.state.costUsd = 0
    this.state.history = []
    delete this.state.page
    delete this.state.currentId
  }

  private update(status: string, error?: string): void {
    this.state.phase = this.analysis ? 'analyzing' : this.mode
    this.state.status = status
    this.state.error = error
    this.changed()
  }

  command(value: unknown): void {
    const command = record(value)
    switch (command.action) {
      case 'pause':
      case 'stop':
        this.cancel(command.action === 'pause' ? 'paused' : 'idle')
        this.update(this.mode === 'paused' ? 'Monitoraggio in pausa.' : 'Monitoraggio fermato.')
        return
      case 'clear':
        this.reset()
        this.update('Cronologia e brano cancellati. Monitoraggio fermato.')
        return
      case 'settings': {
        const next = settings(command.settings, this.state.settings)
        this.cancel(this.mode)
        this.state.settings = next
        this.state.model = next.model
        this.pageKey = this.observed = ''
        delete this.state.page
        delete this.state.currentId
        this.update('Opzioni aggiornate.')
        return
      }
      case 'followup': {
        if (typeof command.text !== 'string' || !command.text.trim() || command.text.length > 1200 || this.analysis) throw new Error('Richiesta non valida o analisi già attiva.')
        const previous = this.state.history.find(result => result.id === command.resultId)
        const source = previous && this.sources.get(previous.id)
        if (!source || !previous) throw new Error('Risultato non più disponibile.')
        this.cancel(this.mode)
        void this.analyze(source, '', { request: command.text.trim(), previous })
        return
      }
      case 'start':
      case 'refresh':
      case 'analyze':
        if (!this.sessionId) throw new Error('Collega la scheda dal popup NEB.')
        if (this.analysis) throw new Error('Analisi già attiva.')
        this.cancel(command.action === 'start' ? 'watching' : this.mode)
        this.update('Acquisizione della pagina…')
        void this.capture(command.action)
        return
      default: throw new Error('Comando NEB Test sconosciuto.')
    }
  }

  async poll(): Promise<void> {
    if (this.state.settings.automatic && this.mode === 'watching' && !this.reading && !this.analysis) await this.capture('poll')
  }

  private async capture(action: 'poll' | 'start' | 'analyze' | 'refresh'): Promise<void> {
    const browser = this.state.browser
    if (!browser) return
    const operation = new AbortController()
    this.reading = operation
    const { capture, automatic } = this.state.settings
    const explicit = action !== 'poll'
    const read = async (image: boolean) => snapshot(await this.read(this.sessionId, image, operation.signal), this.sessionId, browser.origin)
    try {
      let raw = await read(capture === 'image' || (explicit && capture === 'hybrid'))
      if (operation.signal.aborted) return
      const changed = raw.revision !== this.revision || exerciseText(raw.text) !== this.observed
      const needsVisual = raw.visual && raw.text.length < 80
      if (!explicit && !changed && capture !== 'image' && !needsVisual && !this.pendingKey) return
      if (!explicit && capture === 'hybrid' && (changed || needsVisual || this.pendingKey)) {
        raw = await read(true)
        if (operation.signal.aborted) return
      }
      const text = capture === 'image' ? '' : raw.text
      if (!text && !raw.image) throw new Error('Contenuto non disponibile. Porta in primo piano la scheda o scegli la lettura del testo.')
      this.retryCount = 0
      const key = fingerprint(JSON.stringify([exerciseText(text), capture === 'image' || !text || needsVisual ? raw.image : '', this.state.settings]))
      const same = key === this.pageKey
      this.observed = exerciseText(raw.text)
      this.revision = raw.revision
      if (!explicit && same && !this.pendingKey) return
      const page = { title: raw.title, text, image: raw.image }
      browser.title = raw.title
      this.state.page = page
      this.pageKey = key
      this.state.currentId = this.cache.get(key)
      if (action !== 'analyze' && (action === 'refresh' || !automatic || this.state.currentId)) {
        this.pendingKey = ''
        this.update(this.state.currentId ? 'Risultato già disponibile.' : 'Pagina acquisita. Premi Analizza.')
        return
      }
      if (!explicit && this.pendingKey !== key) {
        this.pendingKey = key
        this.update('Nuovo contenuto. Attendo che la pagina sia pronta.')
        return
      }
      this.pendingKey = ''
      void this.analyze({ page, passage: this.passage }, key)
    } catch (error) {
      if (operation.signal.aborted) return
      this.pendingKey = ''
      this.pageKey = this.observed = ''
      delete this.state.currentId
      delete this.state.page
      if (this.retryCount++ < 2 || explicit) this.update('Lettura della scheda sospesa.', error instanceof Error ? error.message : 'Lettura non riuscita.')
    } finally {
      if (this.reading === operation) this.reading = undefined
    }
  }

  private async analyze(source: Source, key: string, followup?: ExerciseInput['followup']): Promise<void> {
    const operation = new AbortController()
    this.analysis = operation
    this.update(TEST_MODELS[this.state.settings.model] + ' sta analizzando la richiesta…')
    try {
      const output = await this.solve({ ...source, settings: { ...this.state.settings }, followup }, operation.signal)
      if (operation.signal.aborted) return
      this.state.costUsd += output.costUsd
      // The exercise can advance while the model is working. Never label an old result as current.
      let stillCurrent = true
      let verificationFailed = false
      if (key && this.state.browser) {
        try {
          const current = snapshot(await this.read(this.sessionId, !source.page.text, operation.signal), this.sessionId, this.state.browser.origin)
          stillCurrent = current.revision === this.revision && exerciseText(current.text) === this.observed &&
            (source.page.text !== '' || current.image === source.page.image)
        } catch {
          stillCurrent = false
          verificationFailed = true
        }
        if (operation.signal.aborted) return
      }
      const result = { id: randomUUID(), title: source.page.title, type: output.type, answers: output.answers, warning: output.warning, createdAt: Date.now() }
      if (key && output.passage.trim() && output.passage !== this.passage) {
        this.passage = output.passage
        this.cache.clear()
      }
      this.sources.set(result.id, source)
      this.state.history.unshift(result)
      if (key) this.cache.set(key, result.id)
      if (this.state.history.length > 20) {
        const last = this.state.history.pop()!
        this.sources.delete(last.id)
        for (const [hash, id] of this.cache) if (id === last.id) this.cache.delete(hash)
      }
      this.analysis = undefined
      this.state.currentId = stillCurrent ? result.id : undefined
      if (!stillCurrent) {
        delete this.state.page
        this.observed = this.pageKey = ''
      }
      this.update(verificationFailed ? 'Verifica della scheda non riuscita. Risposta salvata in Cronologia. Premi Aggiorna per verificare la pagina.'
        : stillCurrent ? 'Analisi completata.' : 'Pagina cambiata. Il risultato precedente è in cronologia.')
      if (this.mode === 'watching') void this.poll()
    } catch (error) {
      if (operation.signal.aborted) return
      this.analysis = undefined
      this.update('Analisi non riuscita. Premi Analizza per riprovare.', error instanceof Error ? error.message : 'Errore di analisi.')
    }
  }
}
