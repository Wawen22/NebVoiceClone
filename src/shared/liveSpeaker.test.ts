import { expect, it } from 'vitest'
import { DEFAULT_SETTINGS } from './contracts'
import { DEFAULT_LIVE_CONFIG, parseLiveTurnRequest, stripVocalTags } from './live'
import { liveSpeechLanguageIssue } from './liveLanguage'
import { guidedReference, parseGuidedTurn, parseReviewSession, newReviewSession, trajectoryReference } from './s2sReview'
import { parseSettings, validateSettingsPatch } from './settings'
import { activeVoiceGender } from './speechRequest'
import { parseVoiceProfile, serializeVoiceProfile, voiceProfileGender } from './voiceProfile'

const turn = () => ({ requestId: 'live-1', profile: DEFAULT_LIVE_CONFIG.profiles[0], background: 'Fatti', persona: 'Naturale', history: [], transcript: 'Come va?' })

it('removes vocal tags for display and Fish without touching ordinary text', () => {
  expect(stripVocalTags('<sigh> Ok, va bene. Cioè <short pause> forse no.')).toBe('Ok, va bene. Cioè forse no.')
  expect(stripVocalTags('Se x < 3 e y > 2')).toBe('Se x < 3 e y > 2')
  expect(liveSpeechLanguageIssue('<sigh> <laugh> <short pause> Va bene, ci sto.', 'it')).toBeNull()
})

it('accepts the session speaker and rejects an unknown gender', () => {
  expect(parseLiveTurnRequest({ ...turn(), speaker: { vocalTags: true, gender: 'F' } }).speaker).toEqual({ vocalTags: true, gender: 'F' })
  expect(parseLiveTurnRequest({ ...turn(), speaker: { vocalTags: false } }).speaker).toEqual({ vocalTags: false })
  expect(() => parseLiveTurnRequest({ ...turn(), speaker: { vocalTags: true, gender: 'X' } })).toThrow('Voce NEB Live non valida')
})

it('stores voice genders per voice and finds the one that will speak', () => {
  const patch = validateSettingsPatch({ voiceGenders: { voice_abc123: 'M', '12345678-1234-4123-8123-123456789abc': 'F' } })
  const gemini = parseSettings({ ...DEFAULT_SETTINGS, ...patch, geminiVoiceId: 'Kore' })
  expect(gemini.voiceGenders).toEqual(patch.voiceGenders)
  expect(activeVoiceGender({ ...gemini, geminiVoiceId: 'voice_abc123' })).toBe('M')
  expect(activeVoiceGender({ ...gemini, providerId: 'fish-openrouter', fishVoice: { id: '12345678-1234-4123-8123-123456789abc', displayName: 'Fish', createdAt: '2026-10-06T00:00:00Z' } })).toBe('F')
  expect(activeVoiceGender(gemini)).toBeUndefined()
  expect(() => validateSettingsPatch({ voiceGenders: { voice_abc123: 'altro' } })).toThrow('Invalid voice genders')
  expect(parseSettings({ ...DEFAULT_SETTINGS, voiceGenders: 'corrotto' }).voiceGenders).toEqual({})
})

it('carries the gender in exported voice profiles and accepts older files without it', () => {
  const voice = { id: 'voice_abc123', displayName: 'Voce di Neb', model: 'gemini-3.8-flash-tts' as const, createdAt: '2026-09-28T20:00:00.000Z' }
  const exported = JSON.parse(serializeVoiceProfile(voice, 'F'))
  expect(parseVoiceProfile(exported)).toEqual(voice)
  expect(voiceProfileGender(exported)).toBe('F')
  expect(voiceProfileGender(JSON.parse(serializeVoiceProfile(voice)))).toBeUndefined()
})

it('outlines only what NEB said to Model A, in order, for steering Model B', () => {
  const history = [
    { role: 'neb', text: 'Houston, il cibo è sparito!' },
    { role: 'interlocutor', text: 'Il robottino ha mangiato i sottaceti.' },
    { role: 'neb', text: '<sigh> Ok, allora razioniamo il dentifricio.' }
  ]
  const outline = guidedReference(history)
  expect(outline).toContain('2 battute NEB, 1 risposte del modello')
  expect(outline).toContain('1. Houston, il cibo è sparito!')
  expect(outline).toContain('2. Ok, allora razioniamo il dentifricio.')
  expect(outline).not.toContain('robottino')
  const long = Array.from({ length: 60 }, (_, i) => ({ role: 'neb', text: `Battuta ${i} `.repeat(40) }))
  expect(guidedReference(long).length).toBeLessThanOrEqual(7500)
  expect(parseGuidedTurn({ plan: 'Piano', subject: 'B', targetMinutes: 7, targetTurns: 10, reference: outline, elapsedSeconds: 0, userTurns: 0 }).reference).toBe(outline)
})

it('steers Model B with the outline of A when there is one, keeping older sessions valid', () => {
  const history = [{ role: 'neb', text: 'Mi sono accorto che manca il parmigiano.' }, { role: 'interlocutor', text: 'Usa il pangrattato.' }]
  const reference = trajectoryReference(history, '1. Introduce la mancanza di latticini e chiede come restare cremosi.')
  expect(reference).toContain('1 battute NEB, 1 risposte del modello')
  expect(reference).toContain('Introduce la mancanza di latticini')
  expect(reference).not.toContain('Mi sono accorto')
  expect(trajectoryReference(history)).toContain('1. Mi sono accorto che manca il parmigiano.')
  const session = newReviewSession()
  const older = JSON.parse(JSON.stringify(session)); delete older.openingTextB
  expect(parseReviewSession(older).openingTextB).toBeUndefined()
  session.runs.A.outline = 'Traccia'; session.openingTextB = 'Apertura B'
  expect(parseReviewSession(session)).toMatchObject({ openingTextB: 'Apertura B', runs: { A: { outline: 'Traccia' } } })
  expect(parseGuidedTurn({ plan: 'Piano', subject: 'B', targetMinutes: 3, maxMinutes: 5, targetTurns: 4, elapsedSeconds: 0, userTurns: 0 }).maxMinutes).toBe(5)
})
