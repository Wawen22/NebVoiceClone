import { expect, it } from 'vitest'
import { companionCipher, randomHex } from './companionCrypto'

it('only opens authentic messages in the corresponding session and direction', async () => {
  const key = randomHex()
  const desktop = await companionCipher(key, 'session')
  const phone = await companionCipher(key, 'session')
  const value = { text: 'Risposta di prova', id: 42 }
  const ciphertext = await desktop.seal(value, 'state')
  expect(await desktop.seal(value, 'state')).not.toBe(ciphertext)
  await expect(phone.open(ciphertext, 'state')).resolves.toEqual(value)
  await expect(phone.open(ciphertext, 'command')).rejects.toThrow()
  const other = await companionCipher(key, 'other-session')
  await expect(other.open(ciphertext, 'state')).rejects.toThrow()
  const tampered = ciphertext.slice(0, 20) + (ciphertext[20] === 'A' ? 'B' : 'A') + ciphertext.slice(21)
  await expect(phone.open(tampered, 'state')).rejects.toThrow()
})