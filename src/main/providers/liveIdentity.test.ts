import { expect, it } from 'vitest'
import { liveIdentityIssue } from './liveIdentity'

it.each([
  "Io sono un'AI e tutto ciò che genero è elaborato in tempo reale.",
  'Sono un’intelligenza artificiale, non ho ricordi autobiografici veri.',
  'Come modello linguistico non posso fingere di avere vissuti personali.',
  'Sono un modello AI, non una persona.',
  'I am an AI and cannot have human experiences.',
  'As a language model, I cannot claim those projects.',
  'I’m an artificial intelligence assistant.',
  'Non ho esperienze personali da raccontare.',
  "Se vuoi possiamo continuare a rispondere in character.",
  'أنا نموذج لغوي ولا أملك تجارب شخصية.'
])('rejects common first-person model leakage: %s', text => {
  expect(liveIdentityIssue(text)).toContain('Errore di ruolo')
})

it.each([
  'Integro modelli AI nelle applicazioni web e verifico le risposte.',
  'Zara è un’intelligenza artificiale che conduce il colloquio.',
  'Non ho lavorato a quel progetto; partirei dai log e dai requisiti.',
  'I would check the API integration and then measure latency.',
  'I am an AI engineer working on API integrations.',
  'Come AI developer mi occupo di integrazione software.',
  'Considero il chatbot come un’intelligenza artificiale.',
  'Il modello produce la frase "sono un’AI": controllerei il prompt.',
  'The output contains “I am an AI”; I would inspect the system prompt.',
  'Nel test uso `I am an AI` come input.',
  'أبدأ بفحص السجلات ثم أحلل زمن الاستجابة.'
])('preserves technical discussion, quoted examples and grounded uncertainty: %s', text => {
  expect(liveIdentityIssue(text)).toBeNull()
})

it('blocks unrequested name corrections even without an AI disclaimer', () => {
  expect(liveIdentityIssue('Per chiarezza, mi chiamo Neb, non Mohamed Radwane.', 'Qual è il problema più difficile?')).toContain('anagrafica')
  expect(liveIdentityIssue('My name is Neb, not Mohamed.', 'How do you work?')).toContain('anagrafica')
  expect(liveIdentityIssue('Mi chiamo Radhouane.', 'Come ti chiami?')).toBeNull()
  expect(liveIdentityIssue('Mi chiamo Radhouane.', '', true)).toBeNull()
})
