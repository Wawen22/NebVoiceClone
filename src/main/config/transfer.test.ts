import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DEFAULT_SETTINGS } from '../../shared/contracts'
import { newReviewSession } from '../../shared/s2sReview'

const state = vi.hoisted(() => ({ directory: '', machine: 'source', available: true }))
vi.mock('electron', () => ({
  app: { getPath: () => state.directory },
  safeStorage: {
    isAsyncEncryptionAvailable: async () => state.available,
    getSelectedStorageBackend: () => 'gnome_libsecret',
    encryptStringAsync: async (text: string) => Buffer.from(`${state.machine}:${text}`),
    decryptStringAsync: async (file: Buffer) => {
      if (!file.toString().startsWith(`${state.machine}:`)) throw new Error('Different machine')
      return { result: file.toString().slice(state.machine.length + 1) }
    }
  }
}))
import { exportTransfer, importTransfer } from './transfer'
import { encryptTransfer, decryptTransfer } from './transferArchive'
import { loadPortableEnvironment } from './portableEnvironment'

let root: string
const password = 'test password only 123!'
const names = ['GEMINI_API_KEY', 'GEMINI_API_KEY_NEBVOICCLONE', 'OPENROUTER_API_KEY', 'SIMLI_API_KEY']
let prior: Record<string, string | undefined>
beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'neb-transfer-'))
  state.directory = join(root, 'source'); state.machine = 'source'; state.available = true
  await mkdir(state.directory)
  prior = Object.fromEntries(names.map(name => [name, process.env[name]]))
  for (const name of names) delete process.env[name]
})
afterEach(async () => {
  await rm(root, { recursive: true, force: true })
  for (const name of names) { if (prior[name] === undefined) delete process.env[name]; else process.env[name] = prior[name] }
})

it('transfers all key profiles, local storage and secrets across machines, re-encrypting on the destination', async () => {
  const original = { ...DEFAULT_SETTINGS, outputDeviceId: 'old-pc-speakers', voiceProfiles: { ...DEFAULT_SETTINGS.voiceProfiles, environment: { replicatedVoice: { id: 'voice_original123', displayName: 'Prima', model: 'gemini-3.8-flash-tts', createdAt: '2026-10-01' }, selectedVoiceId: 'voice_original123' } } }
  await writeFile(join(state.directory, 'settings.json'), JSON.stringify(original))
  await writeFile(join(state.directory, 'gemini-key.json'), JSON.stringify({ version: 1, label: 'Saved', encrypted: Buffer.from('source:secret-api-key').toString('base64') }))
  await writeFile(join(state.directory, 'fish-voice.json'), JSON.stringify({ version: 1, encrypted: Buffer.from('source:sample-and-transcript').toString('base64') }))
  await mkdir(join(state.directory, 'Local Storage/leveldb'), { recursive: true })
  await writeFile(join(state.directory, 'Local Storage/leveldb/000003.log'), 'avatar-and-zoom')
  await writeFile(join(state.directory, 'Local Storage/leveldb/LOCK'), 'not copied')
  await writeFile(join(state.directory, 'connection.json'), 'machine-specific: do not copy')
  const review = { ...newReviewSession(), stage: 'plan', scenario: 'Prenotazione hotel', plan: 'Piano guidato' }
  await writeFile(join(state.directory, 'neb-s2s-review.json'), JSON.stringify(review))
  process.env.GEMINI_API_KEY = 'environment-key'
  process.env.SIMLI_API_KEY = 'avatar-key'
  const archive = join(root, 'backup.nebbackup')
  await exportTransfer(archive, password)
  const encrypted = await readFile(archive)
  expect(encrypted.includes(Buffer.from('secret-api-key'))).toBe(false)
  expect(encrypted.includes(Buffer.from('sample-and-transcript'))).toBe(false)
  state.directory = join(root, 'destination'); state.machine = 'destination'
  await mkdir(state.directory)
  await writeFile(join(state.directory, 'settings.json'), 'previous-settings')
  const backup = await importTransfer(archive, password)
  expect(await readFile(join(backup, 'settings.json'), 'utf8')).toBe('previous-settings')
  const settings = JSON.parse(await readFile(join(state.directory, 'settings.json'), 'utf8'))
  expect(settings.replicatedVoice.displayName).toBe('Prima')
  expect(settings.outputDeviceId).toBe('default')
  const key = JSON.parse(await readFile(join(state.directory, 'gemini-key.json'), 'utf8'))
  expect(Buffer.from(key.encrypted, 'base64').toString()).toBe('destination:secret-api-key')
  const fish = JSON.parse(await readFile(join(state.directory, 'fish-voice.json'), 'utf8'))
  expect(Buffer.from(fish.encrypted, 'base64').toString()).toBe('destination:sample-and-transcript')
  expect(await readFile(join(state.directory, 'Local Storage/leveldb/000003.log'), 'utf8')).toBe('avatar-and-zoom')
  await expect(readFile(join(state.directory, 'Local Storage/leveldb/LOCK'))).rejects.toMatchObject({ code: 'ENOENT' })
  await expect(readFile(join(state.directory, 'connection.json'))).rejects.toMatchObject({ code: 'ENOENT' })
  expect(JSON.parse(await readFile(join(state.directory, 'neb-s2s-review.json'), 'utf8'))).toMatchObject({ id: review.id, stage: 'plan', scenario: 'Prenotazione hotel', plan: 'Piano guidato' })
  delete process.env.GEMINI_API_KEY; delete process.env.SIMLI_API_KEY
  await loadPortableEnvironment()
  expect(process.env.GEMINI_API_KEY).toBe('environment-key')
  expect(process.env.SIMLI_API_KEY).toBe('avatar-key')
})

it('rejects wrong passwords and modified archives before changing any destination files', async () => {
  const archive = join(root, 'backup.nebbackup')
  await writeFile(join(state.directory, 'settings.json'), JSON.stringify(DEFAULT_SETTINGS))
  await exportTransfer(archive, password)
  await expect(importTransfer(archive, 'incorrect password')).rejects.toThrow('Password errata')
  expect(JSON.parse(await readFile(join(state.directory, 'settings.json'), 'utf8'))).toEqual(DEFAULT_SETTINGS)
  const bytes = await readFile(archive); bytes[bytes.length - 1] ^= 1
  await expect(decryptTransfer(bytes, password)).rejects.toThrow('Password errata')
})

it('rejects path traversal and unknown environment variables even in authenticated archives', async () => {
  const archive = join(root, 'malicious.nebbackup')
  await writeFile(archive, await encryptTransfer({ version: 1, files: { '../outside': 'ZGF0YQ==' }, secrets: {}, environment: {} }, password))
  await expect(importTransfer(archive, password)).rejects.toThrow('percorso')
  await writeFile(archive, await encryptTransfer({ version: 1, files: {}, secrets: {}, environment: { NODE_OPTIONS: '--inspect' } }, password))
  await expect(importTransfer(archive, password)).rejects.toThrow('Chiavi')
})

it('rejects a corrupt S2S review session before changing any destination files', async () => {
  const archive = join(root, 'corrupt-review.nebbackup')
  await writeFile(join(state.directory, 'settings.json'), 'previous-settings')
  await writeFile(archive, await encryptTransfer({ version: 1, files: { 'neb-s2s-review.json': Buffer.from(JSON.stringify({ ...newReviewSession(), schemaVersion: 99 })).toString('base64') }, secrets: {}, environment: {} }, password))
  await expect(importTransfer(archive, password)).rejects.toThrow('Sessione S2S non valida')
  expect(await readFile(join(state.directory, 'settings.json'), 'utf8')).toBe('previous-settings')
})

it('keeps an existing archive and refuses unavailable local encryption', async () => {
  const archive = join(root, 'existing.nebbackup')
  await writeFile(archive, 'previous backup')
  await expect(exportTransfer(archive, password)).rejects.toMatchObject({ code: 'EEXIST' })
  expect(await readFile(archive, 'utf8')).toBe('previous backup')
  state.available = false
  await expect(importTransfer(archive, password)).rejects.toThrow('Archiviazione cifrata non disponibile')
})

it('fails before writing when original credentials cannot be decrypted', async () => {
  const archive = join(root, 'backup.nebbackup')
  await writeFile(join(state.directory, 'gemini-key.json'), JSON.stringify({ version: 1, encrypted: Buffer.from('other-user:secret').toString('base64') }))
  await expect(exportTransfer(archive, password)).rejects.toThrow('Different machine')
  await expect(readFile(archive)).rejects.toMatchObject({ code: 'ENOENT' })
})
