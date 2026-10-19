import { createCipheriv, createDecipheriv, randomBytes, scrypt as deriveKey } from 'node:crypto'
import { promisify } from 'node:util'

const scrypt = promisify(deriveKey)
export const MAX_TRANSFER_BYTES = 64 * 1024 * 1024
const MAGIC = Buffer.from('NEBTRANSFER1\n')

export async function encryptTransfer(payload: unknown, password: string): Promise<Buffer> {
  if (password.length < 12 || password.length > 1024) throw new Error('Usa una password da 12 a 1024 caratteri.')
  const plain = Buffer.from(JSON.stringify(payload))
  if (plain.length > MAX_TRANSFER_BYTES) throw new Error('Backup troppo grande (massimo 64 MiB).')
  const salt = randomBytes(16), iv = randomBytes(12)
  const key = await scrypt(password, salt, 32) as Buffer
  try {
    const cipher = createCipheriv('aes-256-gcm', key, iv)
    const data = Buffer.concat([cipher.update(plain), cipher.final()])
    return Buffer.concat([MAGIC, salt, iv, cipher.getAuthTag(), data])
  } finally { key.fill(0); plain.fill(0) }
}

export async function decryptTransfer(file: Buffer, password: string): Promise<unknown> {
  const offset = MAGIC.length
  if (file.length < offset + 45 || file.length > MAX_TRANSFER_BYTES + offset + 44 || !file.subarray(0, offset).equals(MAGIC)) throw new Error('Il file non è un backup NEB valido.')
  if (password.length < 12 || password.length > 1024) throw new Error('Password non valida.')
  const key = await scrypt(password, file.subarray(offset, offset + 16), 32) as Buffer
  let plain: Buffer | undefined
  try {
    const cipher = createDecipheriv('aes-256-gcm', key, file.subarray(offset + 16, offset + 28))
    cipher.setAuthTag(file.subarray(offset + 28, offset + 44))
    plain = Buffer.concat([cipher.update(file.subarray(offset + 44)), cipher.final()])
    return JSON.parse(plain.toString('utf8'))
  } catch { throw new Error('Password errata o backup danneggiato. Nessun dato è stato modificato.') }
  finally { key.fill(0); plain?.fill(0) }
}
