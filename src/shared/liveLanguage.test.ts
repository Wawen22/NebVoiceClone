import { expect, it } from 'vitest'
import { liveSpeechLanguageIssue, resolveLiveLanguage } from './liveLanguage'

it('uses the entire question, ignores quoted examples and follows a clear change of language', () => {
  const history = [{ role: 'interlocutor' as const, text: 'How do you check a claim?' }]
  expect(resolveLiveLanguage('auto', 'Come valuti una risposta?', history)).toBe('it')
  expect(resolveLiveLanguage('auto', 'Why?', [])).toBe('en')
  expect(resolveLiveLanguage('auto', 'What does “dove posso trovare una farmacia aperta” mean?', [])).toBe('en')
  expect(resolveLiveLanguage('auto', 'SQL?', [])).toBe('auto')
  expect(resolveLiveLanguage('en', 'Come lo faresti?', [])).toBe('en')
  expect(resolveLiveLanguage('auto', 'How would you assess this query for a user in Italy? Modena?', [])).toBe('en')
  expect(liveSpeechLanguageIssue('Sure. Sì, assolutamente.', 'en')).toContain('italiana')
  expect(liveSpeechLanguageIssue('I would translate it as “Come posso aiutarti?”.', 'en')).toBeNull()
})

it('detects Italian sentences in English speech, including after an English introduction', () => {
  expect(liveSpeechLanguageIssue('Sure, happy to explain. Ehm, guarda, quindi partirei dai log e poi userei un profiler.', 'en')).toContain('italiana')
})

it('accepts technical English, proper names and quoted code regardless of Italian background', () => {
  expect(liveSpeechLanguageIssue('Well, I would inspect the logs first. Then I would run EXPLAIN on the query. The field is called "il che sono".', 'en')).toBeNull()
  expect(liveSpeechLanguageIssue('I would inspect the logs first.', 'auto')).toBeNull()
})

it('detects English prose under Italian and missing Arabic prose under Arabic', () => {
  expect(liveSpeechLanguageIssue('I would inspect the logs first and then explain this.', 'it')).toContain('inglese')
  expect(liveSpeechLanguageIssue('I would inspect the logs first.', 'ar')).toContain('arabo')
  expect(liveSpeechLanguageIssue('أبدأ بفحص السجلات ثم أحلل زمن الاستجابة.', 'ar')).toBeNull()
})
