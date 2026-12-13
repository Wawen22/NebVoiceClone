import type { AppSettings, SynthesisRequest } from '../../../shared/contracts'
import { stripVocalTags, type LiveProfile } from '../../../shared/live'
import { buildSpeechRequest } from '../../../shared/speechRequest'

const styles = {
  en: 'English only. Read the supplied text verbatim; no translation or additions. Natural pace and short pauses.',
  it: 'Italiano, parlato spontaneo. Leggi il testo così com’è, senza tradurre né aggiungere. Ritmo naturale.',
  ar: 'Arabic only. Read the supplied text verbatim; no translation or additions. Natural pace and short pauses.',
  auto: 'Read the supplied text verbatim in its language. No translation or additions. Natural pace and short pauses.'
}

export function buildLiveSpeechRequest(settings: AppSettings, text: string, language: LiveProfile['language'] = 'auto', verbatim = false): SynthesisRequest {
  // Only Gemini turns <sigh>-style tags into sounds; Fish would read them out.
  const spoken = verbatim || settings.providerId === 'gemini' ? text : stripVocalTags(text)
  return { ...buildSpeechRequest(settings, spoken, language !== 'auto' ? language : undefined), ...(settings.providerId === 'gemini' ? {style: styles[language]} : {}) }
}
