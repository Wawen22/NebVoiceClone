import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { expect, it } from 'vitest'
import { NEB_EXTENSION_ID } from '../../shared/outlier'

it('derives the fixed extension ID from the manifest key as Chrome does', () => {
  const manifest = JSON.parse(readFileSync('browser-extension/manifest.json', 'utf8'))
  const hash = createHash('sha256').update(Buffer.from(manifest.key, 'base64')).digest('hex').slice(0, 32)
  expect([...hash].map((digit) => String.fromCharCode(97 + parseInt(digit, 16))).join('')).toBe(NEB_EXTENSION_ID)
})
