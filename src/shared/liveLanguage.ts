import { stripVocalTags, type LiveHistoryItem, type LiveProfile } from './live'

type Language = LiveProfile['language']

const italian = new Set((
  'il lo gli la le una un uno del della delle degli dello dei dal dalla al alla alle nel nella ' +
  'sulla con per di da che perché quindi poi anche oppure questo questa questi queste quello quella ' +
  'sono ho hai ha abbiamo è sì non mi mio mia miei mie ti tuo tua ci si può puoi potresti faccio ' +
  'farei userei controllerei praticamente guarda partirei prima dopo se ma più già quando dove quanto ' +
  'quali quale cosa esempio verifico controllo sempre fonti risultato risposta esperienza dipende ' +
  'contesto utile domanda grazie certo assolutamente lavoro lavori vorrei direi italiano ' +
  'dire caso facendo senza molto importante bene facciamo possiamo bisogna capire ' +
  'risultati valuto valutare intento utente cerco guardo confronto ricerche ricerca affidabile qualità'
).split(' '))
const english = new Set((
  'the would with that this because should first then which their while could does are explain ' +
  'what how why when where who whose can do did you your yours we our is it them they there was were ' +
  'to and of for from about into on my have has had will please give tell describe walk through ' +
  'example if but by an actually usually check answer results sources depends sure yes thanks ' +
  'yourself me more something find verify evaluate approach another clarify experience'
).split(' '))

// Quoted examples, search queries and code often use a different language from the question.
function prose(text: string): string {
  const spoken = stripVocalTags(text).trim()
  const unquoted = spoken.replace(/```[\s\S]*?```|`[^`\n]*`|"[^"\n]*"|“[^”\n]*”|«[^»\n]*»/gu, ' ')
  return /\p{L}/u.test(unquoted) ? unquoted : spoken
}

function detectLanguage(text: string): Language {
  const words = text.toLowerCase().match(/\p{L}+/gu) ?? []
  let it = 0, en = 0, ar = 0
  for (const word of words) {
    if (italian.has(word)) it++
    if (english.has(word)) en++
    if (/\p{Script=Arabic}/u.test(word)) ar++
  }
  if (ar >= 2 && ar > it && ar > en) return 'ar'
  if (it >= 2 && it > en) return 'it'
  if (en >= 2 && en > it) return 'en'
  const first = words[0]
  if (first && words.length <= 3) {
    if (/^(why|how|what|when|where|which|who|explain|elaborate|yes|thanks|sure)$/.test(first)) return 'en'
    if (/^(perché|perchè|quale|quali|dove|quando|sì|certo|grazie|assolutamente|dipende)$/.test(first) || /^come (va|lavori|fai|mai)$/.test(words.join(' '))) return 'it'
  }
  return 'auto'
}

export function resolveLiveLanguage(profile: Language, question: string, history: LiveHistoryItem[]): Language {
  if (profile !== 'auto') return profile
  const current = detectLanguage(prose(question))
  if (current !== 'auto') return current
  for (let index = history.length - 1; index >= 0; index--) {
    const turn = history[index]
    if (turn.role !== 'interlocutor') continue
    const previous = detectLanguage(prose(turn.text))
    if (previous !== 'auto') return previous
  }
  return 'auto'
}

export function liveSpeechLanguageIssue(text: string, language: Language): string | null {
  if (language === 'auto') return null
  if (language === 'ar') return /\p{Script=Arabic}/u.test(text) ? null : 'La risposta deve essere in arabo.'
  for (const sentence of prose(text).split(/[.!?…\n]/)) {
    const actual = detectLanguage(sentence)
    if (language === 'en' && actual === 'it') return 'La risposta contiene una frase italiana: text deve essere esclusivamente in inglese.'
    if (language === 'it' && actual === 'en') return 'La risposta contiene una frase inglese: text deve essere esclusivamente in italiano.'
  }
  return null
}

export function liveLanguageInstruction(language: Language): string {
  if (language === 'auto') return 'Follow the language spoken by the interlocutor in the current audio. Keep English questions and answers in English even when the profile, examples, background or quoted search queries are Italian. For ambiguous follow-ups use the most recent clear interlocutor language. Preserve transcript in its original language.'
  const name = { en: 'English', it: 'Italian', ar: 'Arabic' }[language]
  return `MANDATORY OUTPUT LANGUAGE: ${name}. The JSON text field must contain only ${name} speech, every sentence and filler. This overrides the language and examples of the persona, background, history and question. Translate their meaning into ${name}; never copy their foreign filler words. Preserve transcript in the original audio language. Technical identifiers and proper names may stay unchanged.`
}
