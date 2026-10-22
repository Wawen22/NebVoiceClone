import { expect, it } from 'vitest'
import { audioDetachMessage, insertionInvalidationMessage, parseInvalidationReason } from './invalidation'

it('treats a missing or unknown reason from an older extension as a full detach', () => {
  expect(parseInvalidationReason(undefined)).toBe('destination')
  expect(parseInvalidationReason('something-else')).toBe('destination')
  expect(parseInvalidationReason('url')).toBe('url')
  expect(audioDetachMessage('destination')).toBe('Scheda o destinazione cambiata.')
})

it('keeps audio for focus, URL and field changes but explains reloads and closed tabs', () => {
  for (const reason of ['focus', 'url', 'field'] as const) expect(audioDetachMessage(reason)).toBeNull()
  expect(audioDetachMessage('navigation')).toContain('Scheda ricaricata o pagina cambiata')
  expect(audioDetachMessage('closed')).toContain('Scheda chiusa')
  expect(insertionInvalidationMessage('url')).toContain('Indirizzo della pagina cambiato')
})
