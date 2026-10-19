import { app, safeStorage } from 'electron'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'

export const PORTABLE_ENVIRONMENT_KEYS = ['GEMINI_API_KEY', 'GEMINI_API_KEY_NEBVOICCLONE', 'OPENROUTER_API_KEY', 'SIMLI_API_KEY', 'NEB_GEMINI_LABEL_ORIGINAL', 'NEB_GEMINI_LABEL_PROJECT'] as const

export async function loadPortableEnvironment(): Promise<void> {
  let file: string
  try { file = await readFile(join(app.getPath('userData'), 'portable-environment.json'), 'utf8') }
  catch (error) { if ((error as NodeJS.ErrnoException).code === 'ENOENT') return; throw error }
  const record = JSON.parse(file)
  if (record.version !== 1 || typeof record.encrypted !== 'string') throw new Error('Configurazione delle chiavi trasferite non valida.')
  const { result } = await safeStorage.decryptStringAsync(Buffer.from(record.encrypted, 'base64'))
  const values = JSON.parse(result)
  for (const name of PORTABLE_ENVIRONMENT_KEYS) {
    if (!process.env[name] && typeof values[name] === 'string') process.env[name] = values[name]
  }
}
