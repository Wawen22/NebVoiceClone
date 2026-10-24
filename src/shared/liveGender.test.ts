import { expect, it } from 'vitest'
import { agreeFirstPerson } from './liveGender'

it('makes first-person agreement follow the voice gender', () => {
  expect(agreeFirstPerson('Aspetta, mi sono accorto che in casa non ho parmigiano.', 'F')).toBe('Aspetta, mi sono accorta che in casa non ho parmigiano.')
  expect(agreeFirstPerson('Sono stato contento, ma ero un po’ stanco e sarei già pronto.', 'F')).toBe('Sono stata contenta, ma ero un po’ stanca e sarei già pronta.')
  expect(agreeFirstPerson('Mi sono sentita a casa, io stessa ero preoccupata.', 'M')).toBe('Mi sono sentito a casa, io stesso ero preoccupato.')
  expect(agreeFirstPerson('Ci sono rimasto male.', 'F')).toBe('Ci sono rimasta male.')
})

it('leaves plurals, adverbs, nouns and an unknown gender alone', () => {
  const text = 'Le zucchine sono pronte, ci sono solo due fornelli, sono subito da te. Sono Renato e sono a posto.'
  expect(agreeFirstPerson(text, 'F')).toBe(text)
  expect(agreeFirstPerson('Sono molto contento.', undefined)).toBe('Sono molto contento.')
  expect(agreeFirstPerson('Il piatto è pronto, sei stato bravo.', 'F')).toBe('Il piatto è pronto, sei stato bravo.')
  expect(agreeFirstPerson('Sono, ehm, pronto.', 'F')).toBe('Sono, ehm, pronto.')
})
