import { expect, it } from 'vitest'
import { estimateSpeechSeconds, speechParts } from './speechParts'

it('keeps a short script as one request', () => {
  expect(speechParts('  Ciao.\n\nCome stai?  ')).toEqual(['Ciao.\n\nCome stai?'])
  expect(speechParts('   ')).toEqual([])
})

it('groups paragraphs up to the limit and splits an oversized paragraph at sentence ends', () => {
  const paragraph = (n: number) => `Paragrafo ${n}. ` + 'Una frase di prova. '.repeat(3)
  expect(speechParts([1, 2, 3].map(paragraph).join('\n\n'), 160)).toEqual([`${paragraph(1).trim()}\n\n${paragraph(2).trim()}`, paragraph(3).trim()])
  const long = 'Prima frase lunga quanto basta. '.repeat(6).trim()
  const parts = speechParts(long, 100)
  expect(parts.every(part => part.length <= 100)).toBe(true)
  expect(parts.join(' ')).toBe(long)
})

it('estimates about 2.5 words per second', () => {
  expect(estimateSpeechSeconds('')).toBe(0)
  expect(estimateSpeechSeconds('uno due tre quattro cinque')).toBe(2)
})
