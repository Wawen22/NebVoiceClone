import { mkdir, readFile, readdir, rename, rm, stat, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { app, safeStorage } from 'electron'
import { encryptTransfer, decryptTransfer, MAX_TRANSFER_BYTES } from './transferArchive'
import { PORTABLE_ENVIRONMENT_KEYS } from './portableEnvironment'
import { parseSettings } from '../../shared/settings'
import { parseLiveConfig } from '../../shared/live'
import { parseOutlierData } from '../../shared/outlier'
import { parseReviewSession } from '../../shared/s2sReview'

const FILES = ['settings.json', 'neb-live-config.json', 'outlier-projects.json', 'avatar-output.json', 'neb-s2s-review.json'] as const
const SECRETS = ['gemini-key.json', 'fish-voice.json'] as const
interface Payload { version: 1; files: Record<string, string>; secrets: Record<string, { metadata: Record<string, unknown>; plain: string }>; environment: Record<string, string> }
const localStorageFile = (name: string): boolean => /^Local Storage\/leveldb\/(?:CURRENT|MANIFEST-\d+|\d+\.(?:ldb|log))$/.test(name)
const dataFile = (name: string): boolean => (FILES as readonly string[]).includes(name) || localStorageFile(name)
async function optional(path: string): Promise<Buffer | null> {
  try { return await readFile(path) } catch (error) { if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null; throw error }
}
async function requireSecureStorage(): Promise<void> {
  if (!await safeStorage.isAsyncEncryptionAvailable() || (process.platform === 'linux' && safeStorage.getSelectedStorageBackend() === 'basic_text')) throw new Error('Archiviazione cifrata non disponibile. Esegui il trasferimento da Windows.')
}

export async function exportTransfer(path: string, password: string): Promise<void> {
  await requireSecureStorage()
  const directory = app.getPath('userData')
  const payload: Payload = { version: 1, files: {}, secrets: {}, environment: {} }
  for (const name of FILES) {
    const file = await optional(join(directory, name))
    if (file) payload.files[name] = file.toString('base64')
  }
  let entries: string[] = []
  try { entries = await readdir(join(directory, 'Local Storage', 'leveldb')) }
  catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error }
  for (const entry of entries) {
    const name = `Local Storage/leveldb/${entry}`
    if (localStorageFile(name)) payload.files[name] = (await readFile(join(directory, name))).toString('base64')
  }
  for (const name of SECRETS) {
    const file = await optional(join(directory, name))
    if (!file) continue
    const record = JSON.parse(file.toString('utf8'))
    if (record.version !== 1 || typeof record.encrypted !== 'string') throw new Error(`Dati cifrati non validi: ${name}`)
    const { result } = await safeStorage.decryptStringAsync(Buffer.from(record.encrypted, 'base64'))
    const { encrypted: _encrypted, ...metadata } = record
    payload.secrets[name] = { metadata, plain: result }
  }
  for (const name of PORTABLE_ENVIRONMENT_KEYS) if (process.env[name]) payload.environment[name] = process.env[name]!
  // Exclusive creation prevents overwriting a previous transfer accidentally.
  await writeFile(path, await encryptTransfer(payload, password), { mode: 0o600, flag: 'wx' })
}

function validatePayload(value: unknown): Payload {
  if (!value || typeof value !== 'object') throw new Error('Contenuto del backup non valido.')
  const payload = value as Payload
  if (payload.version !== 1 || !payload.files || !payload.secrets || !payload.environment) throw new Error('Versione del backup non supportata.')
  for (const [name, data] of Object.entries(payload.files)) {
    if (!dataFile(name) || typeof data !== 'string' || !/^[A-Za-z0-9+/]*={0,2}$/.test(data)) throw new Error('Il backup contiene un percorso o un file non valido.')
    const text = Buffer.from(data, 'base64').toString('utf8')
    if (name === 'settings.json') parseSettings(JSON.parse(text))
    if (name === 'neb-live-config.json') parseLiveConfig(JSON.parse(text))
    if (name === 'outlier-projects.json') parseOutlierData(JSON.parse(text))
    if (name === 'neb-s2s-review.json') parseReviewSession(JSON.parse(text))
    if (name === 'avatar-output.json') {
      const avatar = JSON.parse(text)
      if (!/^[a-f0-9]{64}$/.test(avatar.token) || !Number.isInteger(avatar.port) || avatar.port < 1 || avatar.port > 65535) throw new Error('Configurazione avatar non valida.')
    }
  }
  for (const [name, secret] of Object.entries(payload.secrets)) {
    if (!(SECRETS as readonly string[]).includes(name) || !secret || typeof secret.plain !== 'string' || !secret.metadata || secret.metadata.version !== 1 || 'encrypted' in secret.metadata) throw new Error('Credenziali nel backup non valide.')
  }
  for (const [name, data] of Object.entries(payload.environment)) {
    if (!(PORTABLE_ENVIRONMENT_KEYS as readonly string[]).includes(name) || typeof data !== 'string' || data.length > 4096) throw new Error('Chiavi nel backup non valide.')
  }
  return payload
}

export async function importTransfer(path: string, password: string): Promise<string> {
  await requireSecureStorage()
  if ((await stat(path)).size > MAX_TRANSFER_BYTES + 256) throw new Error('Backup troppo grande.')
  const payload = validatePayload(await decryptTransfer(await readFile(path), password))
  const directory = app.getPath('userData')
  const pending = new Map<string, Buffer>()
  for (const [name, data] of Object.entries(payload.files)) pending.set(name, Buffer.from(data, 'base64'))
  // Device IDs belong to the source PC; use system defaults until selected again.
  if (pending.has('settings.json')) {
    const settings = parseSettings(JSON.parse(pending.get('settings.json')!.toString('utf8')))
    pending.set('settings.json', Buffer.from(JSON.stringify({ ...settings, outputDeviceId: 'default', monitorDeviceId: '' }, null, 2)))
  }
  for (const [name, secret] of Object.entries(payload.secrets)) {
    const encrypted = await safeStorage.encryptStringAsync(secret.plain)
    pending.set(name, Buffer.from(JSON.stringify({ ...secret.metadata, encrypted: encrypted.toString('base64') })))
  }
  const encrypted = await safeStorage.encryptStringAsync(JSON.stringify(payload.environment))
  pending.set('portable-environment.json', Buffer.from(JSON.stringify({ version: 1, encrypted: encrypted.toString('base64') })))
  // Keep the destination's exact prior files, including Windows-encrypted credentials.
  const backup = join(directory, `before-transfer-${Date.now()}-${randomUUID()}`)
  await mkdir(backup, { recursive: true })
  const replacements = new Set([...FILES, ...SECRETS, 'portable-environment.json', 'Local Storage/leveldb'])
  const moved: string[] = [], written: string[] = []
  try {
    for (const name of replacements) {
      try {
        await stat(join(directory, name))
        await mkdir(join(backup, name, '..'), { recursive: true })
        await rename(join(directory, name), join(backup, name)); moved.push(name)
      } catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error }
    }
    for (const [name, file] of pending) {
      await mkdir(join(directory, name, '..'), { recursive: true })
      written.push(name)
      await writeFile(join(directory, name), file, { mode: 0o600, flag: 'wx' })
    }
  } catch (error) {
    for (const name of written) await rm(join(directory, name), { force: true })
    // A newly created LevelDB folder must be empty before restoring the old folder.
    if (moved.includes('Local Storage/leveldb')) await rm(join(directory, 'Local Storage/leveldb'), { recursive: true, force: true })
    for (const name of moved) await rename(join(backup, name), join(directory, name))
    throw new Error(`Ripristino non riuscito. Copia precedente: ${backup}`, { cause: error })
  }
  return backup
}
