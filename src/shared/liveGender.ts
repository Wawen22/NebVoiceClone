import type { VoiceGender } from './contracts'

/**
 * Italian first-person agreement after "sono/ero/sarò/sarei": Qwen sometimes copies a
 * masculine line from the plan ("mi sono accorto") even when a female voice speaks it.
 * Only singular -o/-a forms are touched, so third-person plurals ("sono pronte") stay as they are.
 */
const TRIGGERS = new Set(['sono', 'ero', 'sarò', 'sarei'])
const ADVERBS = new Set(['già', 'appena', 'ancora', 'proprio', 'davvero', 'molto', 'così', 'tanto', 'troppo', 'sempre', 'mai', 'più', 'meno', 'ben', 'anche', 'pure', 'abbastanza', 'piuttosto', 'parecchio', 'decisamente', 'veramente', 'assolutamente', 'finalmente', 'quasi', 'solo', 'soltanto', 'po'])
// Masculine stems of irregular participles and common adjectives that agree with the speaker.
const STEMS = new Set('accort rimast mess pres pers sces chius decis cors giunt mort offes sorpres delus confus illus arres indecis convint costrett distratt fatt vist chiest nascost espress rott stanc sicur pront content curios nervos ansios tranquill sincer onest brav nuov pien caric attent perpless stuf liber dispost apert cert incert seren fier orgoglios gelos furios lent pratic espert matt'.split(' '))
// Regular -ato/-uto/-ito words that are not participles of the speaker.
const NOT_PARTICIPLES = new Set(['subito', 'invito', 'sito', 'dito', 'minuto', 'saluto', 'debito', 'credito', 'merito', 'spirito', 'contributo', 'istituto', 'statuto'])

function agrees(word: string): boolean {
  if (word.length < 3 || !/[oa]$/.test(word)) return false
  return STEMS.has(word.slice(0, -1)) || /^\p{L}+(?:at|ut|it)[oa]$/u.test(word) && !NOT_PARTICIPLES.has(`${word.slice(0, -1)}o`)
}

export function agreeFirstPerson(text: string, gender: VoiceGender | undefined): string {
  if (!gender) return text
  const ending = gender === 'F' ? 'a' : 'o'
  const tokens = text.split(/(\p{L}+)/u)
  // Odd indexes are words, even indexes the text between them.
  let scanning = false, afterStato = false
  for (let i = 1; i < tokens.length; i += 2) {
    const word = tokens[i], lower = word.toLowerCase()
    if (scanning && !/^[\s'’]*$/.test(tokens[i - 1])) scanning = false
    if (TRIGGERS.has(lower)) { scanning = true; afterStato = false; continue }
    if (!scanning) continue
    if (ADVERBS.has(lower) || lower === 'un' && tokens[i + 2]?.toLowerCase() === 'po') continue
    if (word === lower && agrees(lower)) {
      tokens[i] = lower.slice(0, -1) + ending
      // "sono stato contento": the participle after stato agrees too.
      if ((lower === 'stato' || lower === 'stata') && !afterStato) { afterStato = true; continue }
    }
    scanning = false
  }
  return tokens.join('').replace(/\b(io\s+)stess[oa]\b/gi, `$1stess${ending}`)
}
